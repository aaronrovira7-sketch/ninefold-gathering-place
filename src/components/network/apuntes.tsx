import { useEffect, useMemo, useRef, useState } from "react";
import { useQueryClient, useSuspenseQuery } from "@tanstack/react-query";
import { Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Clock3,
  Download,
  File,
  FileText,
  Lock,
  Search,
  Trash2,
  Upload,
  Users,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Database } from "@/integrations/supabase/types";
import {
  apunteFileIssue,
  apuntesQuery,
  defaultApunteDeadline,
  formatFileSize,
  isApunteExpired,
  remainingLabel,
  safeApunteFileName,
} from "@/lib/apuntes";
import { Avatar, Empty, SectionTitle, useNetwork } from "./shell";

type Apunte = Database["public"]["Tables"]["apuntes"]["Row"];
type Filter = "todos" | "mios" | "compartidos";

function fileExtension(name: string) {
  return name.includes(".") ? (name.split(".").pop()?.toUpperCase() ?? "ARCHIVO") : "ARCHIVO";
}

function localDeadlineMinimum() {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export function ApuntesPreview() {
  const { data } = useSuspenseQuery(apuntesQuery());
  const n = useNetwork();
  const current = data.notes.filter(
    (note) => note.owner_id === n.user.id || !isApunteExpired(note.deadline),
  );
  return (
    <section className="home-apuntes panel">
      <header className="home-module-heading">
        <div>
          <span>LA BIBLIOTECA DEL CÍRCULO</span>
          <h2>Apuntes</h2>
        </div>
        <Link to="/apuntes" aria-label="Abrir Apuntes">
          <ArrowUpRight size={17} />
        </Link>
      </header>
      {current.slice(0, 3).map((note) => (
        <Link to="/apuntes" key={note.id} className="home-apunte-link">
          <FileText size={18} />
          <span>
            <strong>{note.title}</strong>
            <small>
              {note.subject} · {remainingLabel(note.deadline)}
            </small>
          </span>
        </Link>
      ))}
      {!current.length && (
        <div className="home-apuntes-empty">
          <p>Comparte ese PDF que puede salvar la próxima entrega.</p>
          <Link to="/apuntes">
            SUBIR EL PRIMERO <ArrowUpRight size={14} />
          </Link>
        </div>
      )}
    </section>
  );
}

export function ApuntesPage() {
  const n = useNetwork();
  const qc = useQueryClient();
  const { data } = useSuspenseQuery(apuntesQuery());
  const fileRef = useRef<HTMLInputElement>(null);
  const [composer, setComposer] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [subject, setSubject] = useState("");
  const [description, setDescription] = useState("");
  const [deadline, setDeadline] = useState(() => defaultApunteDeadline());
  const [sharedAll, setSharedAll] = useState(true);
  const [selectedRecipients, setSelectedRecipients] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState("");
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [query, setQuery] = useState("");
  const [subjectFilter, setSubjectFilter] = useState("todas");
  const [filter, setFilter] = useState<Filter>("todos");
  const [now, setNow] = useState(() => new Date());

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    const channel = supabase
      .channel(`apuntes-${n.user.id}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "apuntes" }, () => {
        void qc.invalidateQueries({ queryKey: ["apuntes"] });
        void qc.invalidateQueries({ queryKey: ["network"] });
      })
      .on("postgres_changes", { event: "DELETE", schema: "public", table: "apuntes" }, () => {
        void qc.invalidateQueries({ queryKey: ["apuntes"] });
      })
      .subscribe();
    return () => {
      void supabase.removeChannel(channel);
    };
  }, [n.user.id, qc]);

  const visible = useMemo(
    () =>
      data.notes.filter(
        (note) => note.owner_id === n.user.id || !isApunteExpired(note.deadline, now),
      ),
    [data.notes, n.user.id, now],
  );
  const subjects = useMemo(
    () => Array.from(new Set(visible.map((note) => note.subject))).sort((a, b) => a.localeCompare(b)),
    [visible],
  );
  const filtered = visible.filter((note) => {
    if (filter === "mios" && note.owner_id !== n.user.id) return false;
    if (filter === "compartidos" && note.owner_id === n.user.id) return false;
    if (subjectFilter !== "todas" && note.subject !== subjectFilter) return false;
    const owner = n.profiles.find((profile) => profile.id === note.owner_id)?.username ?? "";
    const haystack = `${note.title} ${note.subject} ${note.description} ${note.file_name} ${owner}`.toLowerCase();
    return haystack.includes(query.trim().toLowerCase());
  });
  const active = visible.filter((note) => !isApunteExpired(note.deadline, now));
  const sharedWithMe = active.filter((note) => note.owner_id !== n.user.id);
  const expiringSoon = active.filter(
    (note) => Date.parse(note.deadline) - now.getTime() < 48 * 60 * 60 * 1000,
  );

  function chooseFile(next: File | undefined) {
    if (!next) return;
    const issue = apunteFileIssue(next.size);
    if (issue) {
      setError(issue);
      setFile(null);
      return;
    }
    setError("");
    setFile(next);
    setTitle((current) => current || next.name.replace(/\.[^.]+$/, "").slice(0, 120));
  }

  function resetComposer() {
    setFile(null);
    setTitle("");
    setSubject("");
    setDescription("");
    setDeadline(defaultApunteDeadline());
    setSharedAll(true);
    setSelectedRecipients([]);
    setError("");
    if (fileRef.current) fileRef.current.value = "";
  }

  async function publish(event: React.FormEvent) {
    event.preventDefault();
    setError("");
    setNotice("");
    if (!file) {
      setError("Elige el archivo que quieres compartir.");
      return;
    }
    const issue = apunteFileIssue(file.size);
    if (issue) {
      setError(issue);
      return;
    }
    const deadlineDate = new Date(deadline);
    if (!deadline || Number.isNaN(deadlineDate.getTime()) || deadlineDate <= new Date()) {
      setError("La fecha límite debe ser posterior a este momento.");
      return;
    }
    if (!sharedAll && selectedRecipients.length === 0) {
      setError("Elige al menos una persona o comparte con toda HELVETICA.");
      return;
    }
    setBusy(true);
    const id = crypto.randomUUID();
    const fileName = safeApunteFileName(file.name);
    const path = `${n.user.id}/${id}/${fileName}`;
    try {
      const { error: uploadError } = await supabase.storage.from("apuntes").upload(path, file, {
        cacheControl: "no-store",
        contentType: file.type || "application/octet-stream",
        upsert: false,
      });
      if (uploadError) throw uploadError;
      const { error: createError } = await supabase.rpc("create_apunte", {
        _id: id,
        _title: title.trim(),
        _description: description.trim(),
        _subject: subject.trim(),
        _file_path: path,
        _file_name: fileName,
        _file_type: file.type || "application/octet-stream",
        _file_size: file.size,
        _deadline: deadlineDate.toISOString(),
        _shared_all: sharedAll,
        _recipient_ids: sharedAll ? [] : selectedRecipients,
      });
      if (createError) {
        await supabase.storage.from("apuntes").remove([path]);
        throw createError;
      }
      await Promise.all([
        qc.invalidateQueries({ queryKey: ["apuntes"] }),
        qc.invalidateQueries({ queryKey: ["network"] }),
      ]);
      resetComposer();
      setComposer(false);
      setNotice("Apunte compartido. Los destinatarios ya pueden abrirlo.");
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo compartir el apunte.");
    } finally {
      setBusy(false);
    }
  }

  async function openFile(note: Apunte, download: boolean) {
    setError("");
    setNotice("");
    if (isApunteExpired(note.deadline)) {
      setError("Este apunte ha caducado y su archivo ya no está disponible.");
      return;
    }
    setOpening(`${note.id}-${download ? "download" : "open"}`);
    try {
      const { data: signed, error: signedError } = await supabase.storage
        .from("apuntes")
        .createSignedUrl(note.file_path, 60, download ? { download: note.file_name } : undefined);
      if (signedError || !signed?.signedUrl) throw signedError ?? new Error("No hay acceso al archivo.");
      const anchor = document.createElement("a");
      anchor.href = signed.signedUrl;
      anchor.target = "_blank";
      anchor.rel = "noopener noreferrer";
      if (download) anchor.download = note.file_name;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo abrir el archivo.");
    } finally {
      setOpening("");
    }
  }

  async function removeNote(note: Apunte) {
    if (!window.confirm(`¿Eliminar «${note.title}» para todas las personas?`)) return;
    setError("");
    setNotice("");
    setBusy(true);
    const { error: deleteError } = await supabase.from("apuntes").delete().eq("id", note.id);
    if (deleteError) setError(deleteError.message);
    else {
      await supabase.storage.from("apuntes").remove([note.file_path]);
      await qc.invalidateQueries({ queryKey: ["apuntes"] });
      setNotice("El apunte se ha eliminado para todos.");
    }
    setBusy(false);
  }

  return (
    <div className="apuntes-page">
      <SectionTitle
        title="APUNTES."
        description="Archivos que ayudan. Personas que eliges. Tiempo que controlas."
      >
        <button
          className="primary-button compact"
          onClick={() => {
            setComposer((current) => !current);
            setError("");
          }}
          aria-expanded={composer}
        >
          {composer ? <X size={17} /> : <Upload size={17} />}
          {composer ? "CERRAR" : "SUBIR APUNTE"}
        </button>
      </SectionTitle>

      <div className="apuntes-stats" aria-label="Resumen de la biblioteca">
        <div>
          <BookOpen size={18} />
          <strong>{active.length}</strong>
          <span>DISPONIBLES</span>
        </div>
        <div>
          <Users size={18} />
          <strong>{sharedWithMe.length}</strong>
          <span>COMPARTIDOS CONTIGO</span>
        </div>
        <div>
          <Clock3 size={18} />
          <strong>{expiringSoon.length}</strong>
          <span>CIERRAN EN 48 H</span>
        </div>
      </div>

      {notice && (
        <p className="success-message" role="status">
          <Check size={16} /> {notice}
        </p>
      )}
      {error && !composer && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}

      {composer && (
        <form className="apunte-composer panel" onSubmit={publish}>
          <header>
            <div>
              <span className="eyebrow">NUEVO ARCHIVO / ACCESO PRIVADO</span>
              <h2>COMPARTE LO QUE SABES.</h2>
            </div>
            <Lock size={24} />
          </header>
          <label
            className={`apunte-dropzone ${file ? "has-file" : ""}`}
            onDragOver={(event) => event.preventDefault()}
            onDrop={(event) => {
              event.preventDefault();
              chooseFile(event.dataTransfer.files[0]);
            }}
          >
            <input
              ref={fileRef}
              type="file"
              aria-label="Archivo del apunte"
              onChange={(event) => chooseFile(event.target.files?.[0])}
              required
            />
            {file ? <FileText size={32} /> : <Upload size={32} />}
            <strong>{file ? file.name : "ELIGE UN ARCHIVO O ARRÁSTRALO AQUÍ"}</strong>
            <span>{file ? formatFileSize(file.size) : "PDF, documentos, imágenes, comprimidos… · Máximo 50 MB"}</span>
            {file && <small>Toca para cambiar el archivo</small>}
          </label>

          <div className="apunte-fields">
            <label>
              TÍTULO
              <input
                aria-label="Título del apunte"
                value={title}
                onChange={(event) => setTitle(event.target.value)}
                maxLength={120}
                placeholder="Ej. Resumen completo del tema 4"
                required
              />
            </label>
            <label>
              ASIGNATURA O TEMA
              <input
                aria-label="Asignatura o tema"
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                maxLength={80}
                list="apunte-subjects"
                placeholder="Ej. Matemáticas"
                required
              />
              <datalist id="apunte-subjects">
                {subjects.map((item) => (
                  <option value={item} key={item} />
                ))}
              </datalist>
            </label>
          </div>
          <label className="apunte-description">
            DESCRIPCIÓN <span>{description.length}/1000</span>
            <textarea
              aria-label="Descripción del apunte"
              value={description}
              onChange={(event) => setDescription(event.target.value)}
              maxLength={1000}
              rows={3}
              placeholder="Qué incluye, para qué sirve o qué páginas son importantes…"
            />
          </label>

          <div className="apunte-access-grid">
            <fieldset className="apunte-sharing">
              <legend>QUIÉN PUEDE VERLO</legend>
              <button
                type="button"
                className={sharedAll ? "selected" : ""}
                aria-pressed={sharedAll}
                onClick={() => setSharedAll(true)}
              >
                <Users size={19} />
                <span>
                  <b>TODA HELVETICA</b>
                  <small>Los nueve miembros</small>
                </span>
                {sharedAll && <Check size={17} />}
              </button>
              <button
                type="button"
                className={!sharedAll ? "selected" : ""}
                aria-pressed={!sharedAll}
                onClick={() => setSharedAll(false)}
              >
                <Lock size={19} />
                <span>
                  <b>SOLO ALGUNAS PERSONAS</b>
                  <small>Tú eliges los destinatarios</small>
                </span>
                {!sharedAll && <Check size={17} />}
              </button>
              {!sharedAll && (
                <div className="apunte-recipient-picker">
                  {n.profiles
                    .filter((profile) => profile.id !== n.user.id)
                    .map((profile) => {
                      const checked = selectedRecipients.includes(profile.id);
                      return (
                        <label key={profile.id}>
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() =>
                              setSelectedRecipients((current) =>
                                checked
                                  ? current.filter((id) => id !== profile.id)
                                  : [...current, profile.id],
                              )
                            }
                          />
                          <Avatar profile={profile} size="small" />
                          <span>@{profile.username}</span>
                          <i>{checked && <Check size={14} />}</i>
                        </label>
                      );
                    })}
                </div>
              )}
            </fieldset>
            <label className="apunte-deadline">
              FECHA LÍMITE DE ACCESO
              <span>
                <Clock3 size={18} />
                <input
                  aria-label="Fecha límite de acceso"
                  type="datetime-local"
                  value={deadline}
                  min={localDeadlineMinimum()}
                  onChange={(event) => setDeadline(event.target.value)}
                  required
                />
              </span>
              <small>
                Al llegar este momento, desaparecerá para los destinatarios y nadie podrá abrir el archivo.
              </small>
            </label>
          </div>
          {error && (
            <p className="form-error" role="alert">
              {error}
            </p>
          )}
          <footer>
            <span>
              <Lock size={13} /> Archivo privado. Sin enlaces públicos.
            </span>
            <button className="primary-button" disabled={busy || !file || !title.trim() || !subject.trim()}>
              <Upload size={17} /> {busy ? "COMPARTIENDO…" : "COMPARTIR APUNTE"}
            </button>
          </footer>
        </form>
      )}

      <section className="apuntes-library" aria-label="Biblioteca de apuntes">
        <div className="apuntes-toolbar panel">
          <label className="apuntes-search">
            <Search size={18} />
            <input
              aria-label="Buscar apuntes"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Buscar por título, tema, archivo o persona…"
            />
            {query && (
              <button type="button" aria-label="Limpiar búsqueda" onClick={() => setQuery("")}>
                <X size={16} />
              </button>
            )}
          </label>
          <select
            aria-label="Filtrar por asignatura"
            value={subjectFilter}
            onChange={(event) => setSubjectFilter(event.target.value)}
          >
            <option value="todas">TODAS LAS MATERIAS</option>
            {subjects.map((item) => (
              <option value={item} key={item}>
                {item}
              </option>
            ))}
          </select>
          <div className="apuntes-filter" aria-label="Filtrar por autor">
            {(
              [
                ["todos", "TODO"],
                ["compartidos", "PARA MÍ"],
                ["mios", "MIS ARCHIVOS"],
              ] as const
            ).map(([value, label]) => (
              <button
                type="button"
                key={value}
                className={filter === value ? "active" : ""}
                aria-pressed={filter === value}
                onClick={() => setFilter(value)}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="apuntes-list">
          {filtered.map((note) => {
            const owner = n.profiles.find((profile) => profile.id === note.owner_id);
            const expired = isApunteExpired(note.deadline, now);
            const recipients = data.recipients.filter((recipient) => recipient.apunte_id === note.id);
            return (
              <article className={`apunte-card panel ${expired ? "is-expired" : ""}`} key={note.id}>
                <div className="apunte-file-mark" aria-hidden="true">
                  <File size={25} />
                  <span>{fileExtension(note.file_name)}</span>
                </div>
                <div className="apunte-card-body">
                  <div className="apunte-card-topline">
                    <span>{note.subject}</span>
                    <span className={expired ? "expired" : ""}>
                      <Clock3 size={13} /> {remainingLabel(note.deadline, now)}
                    </span>
                  </div>
                  <h2>{note.title}</h2>
                  {note.description && <p className="apunte-description-text">{note.description}</p>}
                  <div className="apunte-file-detail">
                    <FileText size={15} />
                    <span>{note.file_name}</span>
                    <small>{formatFileSize(note.file_size)}</small>
                  </div>
                  <div className="apunte-meta">
                    <span className="apunte-owner">
                      <Avatar profile={owner} size="small" />@{owner?.username ?? "miembro"}
                      {note.owner_id === n.user.id && <b>TÚ</b>}
                    </span>
                    <span className="apunte-audience">
                      {note.shared_all ? <Users size={14} /> : <Lock size={14} />}
                      {note.shared_all
                        ? "Toda HELVETICA"
                        : `${recipients.length} ${recipients.length === 1 ? "destinatario" : "destinatarios"}`}
                    </span>
                  </div>
                  {!note.shared_all && recipients.length > 0 && (
                    <div className="apunte-recipient-list" aria-label="Destinatarios">
                      {recipients.map((recipient) => {
                        const profile = n.profiles.find((item) => item.id === recipient.user_id);
                        return <span key={recipient.user_id}>@{profile?.username ?? "miembro"}</span>;
                      })}
                    </div>
                  )}
                  <footer>
                    <span>
                      <Clock3 size={13} />
                      {new Date(note.deadline).toLocaleString("es-ES", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                        hour: "2-digit",
                        minute: "2-digit",
                      })}
                    </span>
                    <div>
                      {!expired && (
                        <>
                          <button
                            className="secondary-button compact"
                            disabled={opening !== ""}
                            onClick={() => void openFile(note, false)}
                          >
                            <ArrowUpRight size={15} />
                            {opening === `${note.id}-open` ? "ABRIENDO…" : "ABRIR"}
                          </button>
                          <button
                            className="primary-button compact"
                            disabled={opening !== ""}
                            onClick={() => void openFile(note, true)}
                          >
                            <Download size={15} />
                            {opening === `${note.id}-download` ? "PREPARANDO…" : "DESCARGAR"}
                          </button>
                        </>
                      )}
                      {expired && <b className="apunte-blocked">ARCHIVO BLOQUEADO</b>}
                      {note.owner_id === n.user.id && (
                        <button
                          className="icon-button apunte-delete"
                          aria-label={`Eliminar ${note.title}`}
                          disabled={busy}
                          onClick={() => void removeNote(note)}
                        >
                          <Trash2 size={17} />
                        </button>
                      )}
                    </div>
                  </footer>
                </div>
              </article>
            );
          })}
        </div>
        {!filtered.length && (
          <Empty
            icon={BookOpen}
            title={query || subjectFilter !== "todas" || filter !== "todos" ? "NINGÚN APUNTE COINCIDE." : "LA BIBLIOTECA ESTÁ LISTA."}
            detail={
              query || subjectFilter !== "todas" || filter !== "todos"
                ? "Prueba otra búsqueda o quita algún filtro."
                : "Sube un archivo, elige a quién va dirigido y decide hasta cuándo estará disponible."
            }
          />
        )}
      </section>
    </div>
  );
}
