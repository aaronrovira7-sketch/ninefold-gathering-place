import { useState, type CSSProperties, type FormEvent } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { CalendarDays, Clock3, Flame, ShieldCheck, Trash2, Users } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { SectionTitle, useNetwork } from "./shell";
import { summarizeUses, useStoreUnlocks, useStoreUses } from "@/lib/store-uses";

const SUBJECTS = [
  { name: "Diseño", teachers: "Irene" },
  { name: "Procesos Preimpresión", teachers: "Carlos y Gloria" },
  { name: "Materiales", teachers: "Jesús" },
  { name: "IPE", teachers: "Pestaña" },
  { name: "Optativa", teachers: "Carlos" },
  { name: "Comercialización", teachers: "Charly" },
] as const;

const IPE_EXEMPT_MEMBERS = [
  "Aarón",
  "Andrea",
  "Angie",
  "Samanta",
  "Isa",
  "Ángeles",
  "Ricely",
] as const;

const IPE_EXEMPT_USERNAMES = new Set([
  "aaron",
  "andrea",
  "angie",
  "samanta",
  "sami",
  "isa",
  "angeles",
  "ricely",
]);

const THRESHOLDS = [
  { total: 6, level: "Leve", detail: "Primera puteada" },
  { total: 15, level: "Media", detail: "Sube el nivel" },
  { total: 20, level: "Alta", detail: "Nivel máximo" },
] as const;

const panelStyle: CSSProperties = {
  borderRadius: 14,
  padding: 20,
};

const labelStyle: CSSProperties = {
  display: "grid",
  gap: 8,
  color: "var(--muted-foreground)",
  fontFamily: "var(--font-mono), monospace",
  fontSize: 10,
  fontWeight: 600,
  letterSpacing: ".7px",
};

const controlStyle: CSSProperties = {
  width: "100%",
  minWidth: 0,
  height: 46,
  padding: "0 12px",
  border: "1px solid var(--border)",
  borderRadius: 9,
  background: "var(--input)",
  color: "var(--foreground)",
  fontFamily: "inherit",
  fontSize: 14,
};

const listStyle: CSSProperties = { listStyle: "none", margin: 0, padding: 0 };

const rowStyle: CSSProperties = {
  display: "flex",
  alignItems: "center",
  justifyContent: "space-between",
  gap: 12,
  padding: "10px 0",
  borderTop: "1px solid var(--border)",
  fontSize: 13,
};

function localDateValue() {
  const date = new Date();
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function normalizeMember(value: string) {
  return value
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

export function AusenciasPage() {
  const network = useNetwork();
  const qc = useQueryClient();
  const isModerator = network.roles.some(
    (role) => role.user_id === network.user.id && role.role === "moderator",
  );
  const [memberId, setMemberId] = useState(network.user.id);
  const profile = network.profiles.find((item) => item.id === memberId);
  const username = profile?.username ?? "";
  const nameOf = (id: string) => {
    const found = network.profiles.find((item) => item.id === id);
    return found?.display_name || found?.username || "Alguien";
  };
  const ipeIsConvalidated = IPE_EXEMPT_USERNAMES.has(normalizeMember(username));
  const [subject, setSubject] = useState<string>(SUBJECTS[0].name);
  const [date, setDate] = useState(localDateValue);

  const subjectBlocked = subject === "IPE" && ipeIsConvalidated;

  const absences = useQuery({
    queryKey: ["absences"],
    queryFn: async () => {
      const { data, error } = await supabase
        .from("absences")
        .select("*")
        .order("day", { ascending: false })
        .order("created_at", { ascending: false });
      if (error) throw new Error(error.message);
      return data;
    },
    refetchInterval: 30_000,
  });
  const refresh = () => qc.invalidateQueries({ queryKey: ["absences"] });
  const streak = network.streaks[network.user.id] ?? 0;
  const uses = useStoreUses();
  const used = summarizeUses(uses.data ?? []);
  const absenceUnlocked = useStoreUnlocks().has("absence");
  const canFree = absenceUnlocked && !used.absenceThisWeek;
  const freeOne = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.rpc("store_remove_absence", { p_id: id });
      if (error) throw new Error(error.message);
    },
    onSuccess: async () => {
      await refresh();
      await qc.invalidateQueries({ queryKey: ["store-uses"] });
    },
  });

  const add = useMutation({
    mutationFn: async () => {
      const { error } = await supabase
        .from("absences")
        .insert({ member_id: memberId, subject, day: date });
      if (error) throw new Error(error.message);
    },
    onSuccess: refresh,
  });
  const remove = useMutation({
    mutationFn: async (id: string) => {
      const { error } = await supabase.from("absences").delete().eq("id", id);
      if (error) throw new Error(error.message);
    },
    onSuccess: refresh,
  });

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!subjectBlocked && date) add.mutate();
  }

  const rows = absences.data ?? [];
  const totals = network.profiles
    .map((item) => ({
      id: item.id,
      total: rows.filter((row) => row.member_id === item.id).length,
    }))
    .sort((a, b) => b.total - a.total);
  const levelFor = (total: number) =>
    [...THRESHOLDS].reverse().find((threshold) => total >= threshold.total)?.level;

  return (
    <div className="ausencias-page" style={{ minWidth: 0 }}>
      <SectionTitle
        title="AUSENCIAS."
        description="SEGUNDA EVALUACIÓN · Cada falta cuenta como una hora."
      />

      <section aria-labelledby="ausencias-umbrales-title" style={{ marginBottom: 26 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            marginBottom: 11,
          }}
        >
          <h2
            id="ausencias-umbrales-title"
            style={{ margin: 0, fontSize: 11, letterSpacing: ".8px", textTransform: "uppercase" }}
          >
            Sistema de puteamiento
          </h2>
          <span style={{ color: "var(--muted-foreground)", fontSize: 11 }}>ausencias totales</span>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))",
            gap: 11,
          }}
        >
          {THRESHOLDS.map((threshold, index) => (
            <article
              className="panel"
              key={threshold.total}
              style={{
                ...panelStyle,
                display: "grid",
                gridTemplateColumns: "auto 1fr",
                alignItems: "center",
                gap: "3px 13px",
                borderTop: `2px solid ${index === 2 ? "var(--destructive)" : "var(--primary)"}`,
              }}
            >
              <strong style={{ gridRow: "1 / span 2", fontSize: 30, lineHeight: 1 }}>
                {threshold.total}
              </strong>
              <span
                style={{
                  color: index === 2 ? "var(--destructive)" : "var(--primary)",
                  fontFamily: "var(--font-mono), monospace",
                  fontSize: 9,
                  fontWeight: 700,
                  letterSpacing: ".7px",
                  textTransform: "uppercase",
                }}
              >
                Puteada {threshold.level.toLowerCase()}
              </span>
              <span style={{ color: "var(--muted-foreground)", fontSize: 11 }}>
                {threshold.detail}
              </span>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="ausencias-asignaturas-title" style={{ marginBottom: 26 }}>
        <div
          style={{
            display: "flex",
            alignItems: "center",
            gap: 9,
            marginBottom: 11,
          }}
        >
          <Users size={16} aria-hidden="true" style={{ color: "var(--primary)" }} />
          <h2
            id="ausencias-asignaturas-title"
            style={{ margin: 0, fontSize: 11, letterSpacing: ".8px", textTransform: "uppercase" }}
          >
            Asignaturas y profes
          </h2>
        </div>
        <div
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
            gap: 11,
          }}
        >
          {SUBJECTS.map((item) => (
            <article
              className="panel"
              key={item.name}
              style={{
                ...panelStyle,
                display: "flex",
                flexDirection: "column",
                alignItems: "flex-start",
                gap: 10,
                minWidth: 0,
                borderTop: `2px solid ${item.name === "IPE" ? "var(--primary)" : "var(--border)"}`,
              }}
            >
              <div>
                <span
                  style={{
                    color: "var(--muted-foreground)",
                    fontFamily: "var(--font-mono), monospace",
                    fontSize: 9,
                    letterSpacing: ".7px",
                    textTransform: "uppercase",
                  }}
                >
                  Asignatura
                </span>
                <h3 style={{ margin: "5px 0 0", fontSize: 18, letterSpacing: "-.4px" }}>
                  {item.name}
                </h3>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 12 }}>
                <span style={{ color: "var(--muted-foreground)" }}>
                  Profe{item.teachers.includes(" y ") ? "s" : ""}:
                </span>
                <strong>{item.teachers}</strong>
              </div>
              {item.name === "IPE" && (
                <div
                  style={{
                    width: "100%",
                    marginTop: 2,
                    paddingTop: 11,
                    borderTop: "1px solid var(--border)",
                  }}
                >
                  <div style={{ display: "flex", alignItems: "center", gap: 7, fontSize: 11 }}>
                    <ShieldCheck size={15} aria-hidden="true" style={{ color: "var(--primary)" }} />
                    <strong>Convalidada para</strong>
                  </div>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginTop: 9 }}>
                    {IPE_EXEMPT_MEMBERS.map((member) => (
                      <span
                        key={member}
                        style={{
                          padding: "4px 8px",
                          border: "1px solid var(--border)",
                          borderRadius: 999,
                          color: "var(--muted-foreground)",
                          fontSize: 10,
                        }}
                      >
                        {member}
                      </span>
                    ))}
                  </div>
                  <p
                    style={{
                      margin: "9px 0 0",
                      color: "var(--muted-foreground)",
                      fontSize: 10,
                      lineHeight: 1.5,
                    }}
                  >
                    No pueden apuntar ausencias de IPE.
                  </p>
                </div>
              )}
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="ausencias-form-title">
        <form
          className="panel"
          onSubmit={submit}
          style={{ ...panelStyle, borderTop: "3px solid var(--primary)" }}
        >
          <header
            style={{
              display: "flex",
              alignItems: "flex-start",
              justifyContent: "space-between",
              gap: 16,
              marginBottom: 20,
            }}
          >
            <div>
              <span
                style={{
                  color: "var(--muted-foreground)",
                  fontFamily: "var(--font-mono), monospace",
                  fontSize: 9,
                  letterSpacing: ".8px",
                }}
              >
                NUEVO REGISTRO · +1 HORA
              </span>
              <h2 id="ausencias-form-title" style={{ margin: "6px 0 0", fontSize: 20 }}>
                Apuntar una ausencia
              </h2>
              <p style={{ margin: "6px 0 0", color: "var(--muted-foreground)", fontSize: 12 }}>
                La verá todo el círculo, con tu nombre.
              </p>
            </div>
            <CalendarDays size={21} aria-hidden="true" style={{ color: "var(--primary)" }} />
          </header>

          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
              gap: 14,
            }}
          >
            <label style={labelStyle}>
              QUIÉN HA FALTADO
              <select
                value={memberId}
                onChange={(event) => setMemberId(event.target.value)}
                style={controlStyle}
              >
                {network.profiles.map((item) => (
                  <option key={item.id} value={item.id}>
                    {nameOf(item.id)}
                  </option>
                ))}
              </select>
            </label>
            <label style={labelStyle}>
              ASIGNATURA
              <select
                value={subject}
                onChange={(event) => setSubject(event.target.value)}
                style={controlStyle}
                aria-label="Asignatura de la ausencia"
              >
                {SUBJECTS.map((item) => (
                  <option
                    key={item.name}
                    value={item.name}
                    disabled={item.name === "IPE" && ipeIsConvalidated}
                  >
                    {item.name}
                    {item.name === "IPE" && ipeIsConvalidated ? " · convalidada" : ""}
                  </option>
                ))}
              </select>
            </label>
            <label style={labelStyle}>
              FECHA
              <input
                type="date"
                value={date}
                max={localDateValue()}
                required
                onChange={(event) => setDate(event.target.value)}
                style={controlStyle}
                aria-label="Fecha de la ausencia"
              />
            </label>
            <div style={labelStyle}>
              HORAS
              <div
                style={{
                  ...controlStyle,
                  display: "flex",
                  alignItems: "center",
                  gap: 9,
                }}
                aria-label="Una hora por ausencia"
              >
                <Clock3 size={16} aria-hidden="true" style={{ color: "var(--primary)" }} />
                <strong style={{ color: "var(--foreground)", fontSize: 13 }}>1 hora</strong>
                <span
                  style={{ marginLeft: "auto", color: "var(--muted-foreground)", fontSize: 10 }}
                >
                  FIJA
                </span>
              </div>
            </div>
          </div>

          {ipeIsConvalidated && (
            <p
              role="status"
              style={{
                display: "flex",
                alignItems: "center",
                gap: 7,
                margin: "13px 0 0",
                color: "var(--muted-foreground)",
                fontSize: 11,
              }}
            >
              <ShieldCheck size={15} aria-hidden="true" style={{ color: "var(--primary)" }} />
              Tiene IPE convalidada: ahí no se le pueden apuntar faltas.
            </p>
          )}

          <footer
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              flexWrap: "wrap",
              gap: 12,
              marginTop: 20,
              paddingTop: 16,
              borderTop: "1px solid var(--border)",
            }}
          >
            <span role="status" style={{ fontSize: 11 }}>
              {add.isError
                ? `No se pudo guardar: ${add.error.message}`
                : add.isSuccess
                  ? "Apuntada."
                  : ""}
            </span>
            <button
              className="primary-button compact"
              type="submit"
              disabled={add.isPending || subjectBlocked}
            >
              {add.isPending ? "APUNTANDO…" : "APUNTAR AUSENCIA"}
            </button>
          </footer>
        </form>
      </section>

      <section aria-labelledby="ausencias-marcador-title" style={{ marginTop: 26 }}>
        <div className="panel" style={panelStyle}>
          <h2 id="ausencias-marcador-title" style={{ margin: "0 0 12px", fontSize: 20 }}>
            Marcador
          </h2>
          {absences.isError ? (
            <p role="alert">No se pudo cargar el registro: {absences.error.message}</p>
          ) : absences.isPending ? (
            <p>Cargando…</p>
          ) : (
            <ul style={listStyle}>
              {totals.map(({ id, total }) => (
                <li key={id} style={rowStyle}>
                  <span>{nameOf(id)}</span>
                  <span>
                    {total} h{levelFor(total) ? ` · Puteada ${levelFor(total)!.toLowerCase()}` : ""}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </div>
      </section>

      {rows.length > 0 && (
        <section aria-labelledby="ausencias-historial-title" style={{ marginTop: 26 }}>
          <div className="panel" style={panelStyle}>
            <h2 id="ausencias-historial-title" style={{ margin: "0 0 12px", fontSize: 20 }}>
              Historial
            </h2>
            {remove.isError && <p role="alert">No se pudo quitar: {remove.error.message}</p>}
            {freeOne.isError && <p role="alert">No se pudo quitar: {freeOne.error.message}</p>}
            <ul style={listStyle}>
              {rows.map((row) => (
                <li key={row.id} style={rowStyle}>
                  <span>
                    <strong>{nameOf(row.member_id)}</strong> · {row.subject} ·{" "}
                    {row.day.split("-").reverse().join("/")}
                    <small style={{ display: "block", color: "var(--muted-foreground)" }}>
                      Apuntada por {nameOf(row.reported_by)}
                    </small>
                  </span>
                  {row.member_id === network.user.id && (
                    <button
                      type="button"
                      className="text-button"
                      disabled={!canFree || freeOne.isPending}
                      title={
                        !absenceUnlocked
                          ? "Desbloquéalo en la tienda de rachas"
                          : used.absenceThisWeek
                            ? "Ya la usaste esta semana"
                            : "Quitar con la tienda de rachas"
                      }
                      onClick={() => {
                        if (
                          window.confirm("¿Usar tu desbloqueo semanal para quitar esta ausencia?")
                        )
                          freeOne.mutate(row.id);
                      }}
                    >
                      <Flame size={14} />{" "}
                      {!absenceUnlocked
                        ? "BLOQUEADO · TIENDA"
                        : used.absenceThisWeek
                          ? "USADO ESTA SEMANA"
                          : "QUITAR CON RACHA"}
                    </button>
                  )}
                  {isModerator && (
                    <button
                      type="button"
                      className="text-button danger"
                      disabled={remove.isPending}
                      onClick={() => {
                        if (window.confirm("¿Quitar esta falta?")) remove.mutate(row.id);
                      }}
                    >
                      <Trash2 size={14} /> QUITAR
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </section>
      )}
    </div>
  );
}
