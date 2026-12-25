import { useCallback, useEffect, useRef, useState } from "react";
import { BookOpen, FileText, Plus, Search, Trash2, Upload, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useNetwork } from "./shell";
import "./fanfic-stories.css";

type Fanfic = { id: string; author_id: string; title: string; synopsis: string; content: string; pdf_path: string | null; created_at: string };
const allowed = ["ricely", "samanta", "sami", "angeles"];
const norm = (v: string) => v.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
const db = supabase as any;

export function FanficsPage() {
  const n = useNetwork();
  const me = n.profiles.find((p) => p.id === n.user.id);
  const canWrite = allowed.includes(norm(me?.username ?? "")) || allowed.includes(norm(me?.display_name ?? ""));
  const pdfRef = useRef<HTMLInputElement>(null);
  const [items, setItems] = useState<Fanfic[]>([]);
  const [loaded, setLoaded] = useState(false);
  const [busy, setBusy] = useState(false);
  const [title, setTitle] = useState("");
  const [synopsis, setSynopsis] = useState("");
  const [content, setContent] = useState("");
  const [pdf, setPdf] = useState<File | null>(null);
  const [search, setSearch] = useState("");
  const [reader, setReader] = useState<{ item: Fanfic; url: string | null } | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const { data, error: e } = await db.from("fanfics").select("*").order("created_at", { ascending: false });
    if (e) setError(e.message); else setItems((data ?? []) as Fanfic[]);
    setLoaded(true);
  }, []);
  useEffect(() => { if (canWrite && !loaded) void load(); }, [canWrite, loaded, load]);

  async function publish(event: React.FormEvent) {
    event.preventDefault();
    if (!title.trim() || (!content.trim() && !pdf)) return setError("Añade texto o un PDF.");
    setBusy(true); setError("");
    try {
      let pdfPath: string | null = null;
      if (pdf) {
        if (pdf.type !== "application/pdf" || pdf.size > 30 * 1024 * 1024) throw new Error("El archivo debe ser PDF y pesar menos de 30 MB.");
        pdfPath = `wall/${n.user.id}/fanfics/${crypto.randomUUID()}.pdf`;
        const up = await supabase.storage.from("network-media").upload(pdfPath, pdf, { contentType: "application/pdf" });
        if (up.error) throw up.error;
      }
      const { error: e } = await db.from("fanfics").insert({ title: title.trim(), synopsis: synopsis.trim(), content, pdf_path: pdfPath });
      if (e) throw e;
      setTitle(""); setSynopsis(""); setContent(""); setPdf(null);
      if (pdfRef.current) pdfRef.current.value = "";
      await load();
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo publicar."); }
    finally { setBusy(false); }
  }

  async function open(item: Fanfic) {
    let url: string | null = null;
    if (item.pdf_path) {
      const { data, error: e } = await supabase.storage.from("network-media").createSignedUrl(item.pdf_path, 3600);
      if (e) return setError(e.message);
      url = data.signedUrl;
    }
    setReader({ item, url });
  }

  async function remove(item: Fanfic) {
    if (!window.confirm("¿Eliminar este fanfic?")) return;
    const { error: e } = await db.from("fanfics").delete().eq("id", item.id);
    if (e) setError(e.message);
    else { if (item.pdf_path) await supabase.storage.from("network-media").remove([item.pdf_path]); await load(); }
  }

  const visible = items.filter((x) => `${x.title} ${x.synopsis}`.toLowerCase().includes(search.toLowerCase()));
  return (
    <div className="creative-page fanfic-page">
      <header className="creative-hero"><span>EL ARCHIVO SECRETO · NINEFOLD</span><h1>FAN<span>FICS.</span></h1><p>Historias que empiezan en una página y se quedan dando vueltas en la cabeza.</p></header>
      {canWrite && <form className="creative-composer" onSubmit={(e) => void publish(e)}>
        <div className="creative-kicker"><Plus size={15}/> NUEVA HISTORIA</div>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Título de tu fanfic" maxLength={180} required />
        <input value={synopsis} onChange={(e) => setSynopsis(e.target.value)} placeholder="Una sinopsis que enganche (opcional)" maxLength={1200}/>
        <textarea value={content} onChange={(e) => setContent(e.target.value)} placeholder="Empieza a escribir aquí… Puedes redactar el fanfic completo o acompañar un PDF." rows={8}/>
        <div className="creative-form-bottom"><button type="button" className="creative-upload" onClick={() => pdfRef.current?.click()}><Upload size={15}/>{pdf?.name ?? "ADJUNTAR PDF"}</button><input ref={pdfRef} hidden type="file" accept="application/pdf" onChange={(e) => setPdf(e.target.files?.[0] ?? null)}/><button disabled={busy} className="creative-submit">{busy ? "PUBLICANDO…" : "PUBLICAR FANFIC"}</button></div>
      </form>}
      {!canWrite && <p className="creative-locked">Este archivo está en acceso anticipado. La lectura y la escritura están reservadas a Ricely, Samanta y Ángeles.</p>}
      <div className="creative-toolbar"><h2>LA ESTANTERÍA</h2><label><Search size={16}/><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Buscar historias…"/></label></div>
      {error && <p className="creative-error">{error}</p>}
      <div className="fanfic-grid">{visible.map((item) => {
        const author = n.profiles.find((p) => p.id === item.author_id);
        return <article className="fanfic-book" key={item.id}><div className="fanfic-cover"><BookOpen size={34}/><span>NINEFOLD · ORIGINAL</span></div><div className="fanfic-info"><small>POR {author?.display_name || author?.username || "MIEMBRO"}</small><h3>{item.title}</h3><p>{item.synopsis || "Una historia por descubrir."}</p><div><button onClick={() => void open(item)}>LEER <BookOpen size={14}/></button>{item.author_id === n.user.id && <button className="fanfic-delete" onClick={() => void remove(item)} aria-label="Eliminar"><Trash2 size={14}/></button>}</div></div></article>;
      })}</div>
      {loaded && !visible.length && <div className="creative-empty"><FileText size={28}/><b>TODAVÍA NO HAY HISTORIAS</b><span>La primera página está esperando.</span></div>}
      {reader && <div className="ebook-backdrop"><section className="ebook-reader"><header><span>LECTOR NINEFOLD</span><button onClick={() => setReader(null)} aria-label="Cerrar lector"><X/></button></header><article className="ebook-page"><small>EDICIÓN DIGITAL · {new Date(reader.item.created_at).toLocaleDateString("es-ES")}</small><h1>{reader.item.title}</h1>{reader.item.synopsis && <p className="ebook-synopsis">{reader.item.synopsis}</p>}{reader.item.content && <div className="ebook-text">{reader.item.content.split(/\n{2,}/).map((p, i) => <p key={i}>{p}</p>)}</div>}{reader.url && <div className="ebook-pdf"><iframe src={reader.url} title={`PDF de ${reader.item.title}`}/></div>}</article></section></div>}
    </div>
  );
}
