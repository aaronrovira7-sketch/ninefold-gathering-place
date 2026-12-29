import { useCallback, useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Camera, ImagePlus, Music2, Play, X, Trash2 } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { CameraCapture } from "./camera-capture";
import { compressImage } from "@/lib/image-compress";
import { useNetwork, Avatar } from "./shell";
import "./fanfic-stories.css";

type Story = { id: string; user_id: string; image_path: string; audio_path: string | null; caption: string; created_at: string; expires_at: string };
const allowed = ["aaron", "isa", "sara", "andrea", "nirvana", "angie"];
const norm = (v: string) => v.toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").trim();
const db = supabase as any;

export function StoriesPage() {
  const n = useNetwork();
  const me = n.profiles.find((p) => p.id === n.user.id);
  const canPost = allowed.includes(norm(me?.username ?? "")) || allowed.includes(norm(me?.display_name ?? ""));
  const [stories, setStories] = useState<Story[]>([]);
  const [urls, setUrls] = useState<Record<string, { image: string; audio: string | null }>>({});
  const [photo, setPhoto] = useState<File | null>(null);
  const [cameraOpen, setCameraOpen] = useState(false);
  const [audio, setAudio] = useState<File | null>(null);
  const [caption, setCaption] = useState("");
  const [busy, setBusy] = useState(false);
  const [selected, setSelected] = useState<Story | null>(null);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    const now = new Date().toISOString();
    const { data: expired } = await db.from("stories").select("id,image_path,audio_path").eq("user_id", n.user.id).lte("expires_at", now);
    if (expired?.length) {
      const paths = expired.flatMap((item: { image_path: string; audio_path: string | null }) => [item.image_path, ...(item.audio_path ? [item.audio_path] : [])]);
      await supabase.storage.from("network-media").remove(paths);
      await db.from("stories").delete().in("id", expired.map((item: { id: string }) => item.id));
    }
    const { data, error: e } = await db.from("stories").select("*").gt("expires_at", now).order("created_at", { ascending: true });
    if (e) { setError(e.message); return; }
    const rows = (data ?? []) as Story[];
    setStories(rows);
    const signed: Record<string, { image: string; audio: string | null }> = {};
    await Promise.all(rows.map(async (s) => {
      const im = await supabase.storage.from("network-media").createSignedUrl(s.image_path, 3600);
      let audioUrl: string | null = null;
      if (s.audio_path) {
        const au = await supabase.storage.from("network-media").createSignedUrl(s.audio_path, 3600);
        audioUrl = au.data?.signedUrl ?? null;
      }
      if (im.data?.signedUrl) signed[s.id] = { image: im.data.signedUrl, audio: audioUrl };
    }));
    setUrls(signed);
  }, [n.user.id]);
  useEffect(() => { void load(); const t = window.setInterval(() => void load(), 60000); return () => clearInterval(t); }, [load]);
  useEffect(() => {
    if (selected) document.body.classList.add("helvetica-immersive-viewer");
    else document.body.classList.remove("helvetica-immersive-viewer");
    return () => document.body.classList.remove("helvetica-immersive-viewer");
  }, [selected]);

  async function deleteStory(story: Story) {
    if (story.user_id !== n.user.id) return;
    if (!window.confirm("¿Borrar esta historia? Esta acción no se puede deshacer.")) return;
    setBusy(true); setError("");
    try {
      const { error: rowError } = await db.from("stories").delete().eq("id", story.id).eq("user_id", n.user.id);
      if (rowError) throw rowError;
      const paths = [story.image_path, ...(story.audio_path ? [story.audio_path] : [])];
      const { error: storageError } = await supabase.storage.from("network-media").remove(paths);
      if (storageError) throw storageError;
      setSelected(null);
      await load();
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo borrar la historia.");
    } finally {
      setBusy(false);
    }
  }

  async function publish(e: React.FormEvent) {
    e.preventDefault();
    if (!photo) return setError("Selecciona una foto.");
    if (!photo.type.startsWith("image/") || photo.size > 15 * 1024 * 1024) return setError("La foto debe ser una imagen de menos de 15 MB.");
    if (audio && (!audio.type.startsWith("audio/") || audio.size > 12 * 1024 * 1024)) return setError("El audio debe pesar menos de 12 MB.");
    setBusy(true); setError("");
    const base = `wall/${n.user.id}/stories/${crypto.randomUUID()}`;
    let imagePath = `${base}.webp`;
    try {
      const normalizedPhoto = await compressImage(photo, 1600, 0.8, true);
      const extension = normalizedPhoto.type === "image/jpeg" ? "jpg" : normalizedPhoto.type.split("/")[1] || "webp";
      imagePath = `${base}.${extension}`;
      const up = await supabase.storage.from("network-media").upload(imagePath, normalizedPhoto, { contentType: normalizedPhoto.type });
      if (up.error) throw up.error;
      let audioPath: string | null = null;
      if (audio) {
        audioPath = `${base}.${audio.name.split(".").pop() || "audio"}`;
        const au = await supabase.storage.from("network-media").upload(audioPath, audio, { contentType: audio.type });
        if (au.error) { await supabase.storage.from("network-media").remove([imagePath]); throw au.error; }
      }
      const { error: e2 } = await db.from("stories").insert({ image_path: imagePath, audio_path: audioPath, caption: caption.trim() });
      if (e2) { await supabase.storage.from("network-media").remove([imagePath, ...(audioPath ? [audioPath] : [])]); throw e2; }
      setPhoto(null); setAudio(null); setCaption(""); await load();
    } catch (e) { setError(e instanceof Error ? e.message : "No se pudo publicar."); }
    finally { setBusy(false); }
  }

  return <div className="creative-page stories-page">
    <header className="creative-hero stories-hero"><span>24 HORAS · SOLO FOTOGRAFÍA</span><h1>HISTO<span>RIAS.</span></h1><p>Momentos en imágenes. Añade una pista de audio si quieres. Desaparecen al cumplir 24 horas.</p></header>
    {canPost ? <form className="story-composer" onSubmit={(e) => void publish(e)}>
      <button type="button" className="story-file" onClick={() => setCameraOpen(true)}><Camera size={20}/><span>TOMAR FOTO CON LA CÁMARA</span></button>
      {cameraOpen && <CameraCapture onClose={() => setCameraOpen(false)} onCapture={(f) => { setPhoto(f); setCameraOpen(false); }} />}
      <label className="story-file"><ImagePlus size={20}/><span>{photo?.name ?? "ELIGE UNA FOTO"}</span><input type="file" accept="image/*" onChange={(e) => setPhoto(e.target.files?.[0] ?? null)}/></label>
      <label className="story-file"><Music2 size={20}/><span>{audio?.name ?? "AÑADIR AUDIO (OPCIONAL)"}</span><input type="file" accept="audio/*" onChange={(e) => setAudio(e.target.files?.[0] ?? null)}/></label>
      <input value={caption} onChange={(e) => setCaption(e.target.value)} maxLength={500} placeholder="Añade un texto…"/>
      <button className="creative-submit" disabled={busy}><Camera size={16}/>{busy ? "PUBLICANDO…" : "PUBLICAR HISTORIA"}</button>
    </form> : <p className="creative-locked">Modo anticipado reservado a Aarón, Isa, Sara, Andrea, Nirvana y Angie. No requiere racha.</p>}
    {error && <p className="creative-error">{error}</p>}
    <div className="story-grid">{stories.map((s) => {
      const profile = n.profiles.find((p) => p.id === s.user_id);
      return <button className="story-card" key={s.id} onClick={() => setSelected(s)}><img src={urls[s.id]?.image} alt={s.caption || "Historia"} /><span><Avatar profile={profile}/><b>{profile?.display_name || profile?.username || "MIEMBRO"}</b></span>{s.audio_path && <i><Music2 size={13}/></i>}</button>;
    })}</div>
    {!stories.length && <div className="creative-empty"><Camera size={28}/><b>EL CÍRCULO ESTÁ EN SILENCIO</b><span>La primera historia puede empezar aquí.</span></div>}
    {selected && urls[selected.id] && createPortal(<div className="story-viewer"><button className="story-viewer-close" onClick={() => setSelected(null)} aria-label="Cerrar historia"><X/></button><img src={urls[selected.id].image} alt={selected.caption}/><div className="story-viewer-caption">{selected.caption}</div>{urls[selected.id].audio && <audio controls autoPlay src={urls[selected.id].audio!}/>}<small>CADUCA {new Date(selected.expires_at).toLocaleTimeString("es-ES", {hour:"2-digit",minute:"2-digit"})}</small>{selected.user_id === n.user.id && <button type="button" className="story-delete-button" disabled={busy} onClick={() => void deleteStory(selected)}><Trash2 size={15}/>{busy ? "BORRANDO…" : "BORRAR MI HISTORIA"}</button>}</div>, document.body)}
  </div>;
}
