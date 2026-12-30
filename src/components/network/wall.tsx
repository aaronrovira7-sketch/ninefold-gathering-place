import { isResolutionPost, networkLabel } from "@/lib/network-labels";
import { useState, useRef, useEffect, useMemo } from "react";
import { compressVideo } from "@/lib/video-compress";
import { useQueryClient, useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate, useSearch, Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  MessageCircle,
  Bookmark,
  ImagePlus,
  Mic,
  Square,
  Send,
  Trash2,
  Plus,
  Search,
  EyeOff,
  X,
  Video,
} from "lucide-react";
import { compressImage } from "@/lib/image-compress";
import { supabase } from "@/integrations/supabase/client";
import { type Post } from "@/lib/network";
import { notifyMember } from "@/lib/pwa-notifications";
import { ANON_PER_MONTH, summarizeUses, useStoreUnlocks, useStoreUses } from "@/lib/store-uses";
import { Avatar, StreakBadge, useNetwork, Empty, SectionTitle, openMemberProfile } from "./shell";

type TapBurst = {
  id: number;
  x: number;
  y: number;
};
export function useAction() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: async (fn: () => PromiseLike<{ error: { message: string } | null }>) => {
      const result = await fn();
      if (result.error) throw new Error(result.error.message);
    },
    onSuccess: () => qc.invalidateQueries({ queryKey: ["network"] }),
  });
}
/** Grabadora de voz (máx. 60 s) con MediaRecorder. */
function useVoiceRecorder() {
  const [recording, setRecording] = useState(false);
  const [seconds, setSeconds] = useState(0);
  const [blob, setBlob] = useState<Blob | null>(null);
  const [url, setUrl] = useState<string | null>(null);
  const rec = useRef<MediaRecorder | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);
  const [error, setError] = useState("");
  const clear = () => {
    if (timer.current) clearInterval(timer.current);
    timer.current = null;
  };
  useEffect(
    () => () => {
      clear();
      rec.current?.stream.getTracks().forEach((t) => t.stop());
    },
    [],
  );
  async function start() {
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mime = ["audio/webm;codecs=opus", "audio/webm", "audio/mp4"].find((m) =>
        typeof MediaRecorder !== "undefined" ? MediaRecorder.isTypeSupported(m) : false,
      );
      const r = new MediaRecorder(stream, mime ? { mimeType: mime } : undefined);
      const chunks: Blob[] = [];
      r.ondataavailable = (e) => e.data.size && chunks.push(e.data);
      r.onstop = () => {
        stream.getTracks().forEach((t) => t.stop());
        const b = new Blob(chunks, { type: r.mimeType || "audio/webm" });
        if (b.size > 0) {
          setBlob(b);
          setUrl(URL.createObjectURL(b));
        }
        setRecording(false);
        clear();
      };
      rec.current = r;
      r.start();
      setSeconds(0);
      setRecording(true);
      timer.current = setInterval(() => {
        setSeconds((s) => {
          if (s + 1 >= 60) r.state === "recording" && r.stop();
          return s + 1;
        });
      }, 1000);
    } catch {
      setError("No se pudo acceder al micrófono. Revisa los permisos.");
      window.alert("No se pudo acceder al micrófono. Revisa los permisos del navegador.");
    }
  }
  function stop() {
    if (rec.current?.state === "recording") rec.current.stop();
  }
  function reset() {
    clear();
    if (rec.current?.state === "recording") {
      rec.current.onstop = () => rec.current?.stream.getTracks().forEach((t) => t.stop());
      rec.current.stop();
    }
    if (url) URL.revokeObjectURL(url);
    setBlob(null);
    setUrl(null);
    setRecording(false);
  }
  const ext = blob?.type.includes("mp4") ? "m4a" : "webm";
  return { recording, seconds, blob, url, start, stop, reset, ext, error };
}

/** Nota de voz del muro con URL firmada. */
export function PrivateAudio({ path }: { path: string }) {
  const { data: url = "" } = useQuery({
    queryKey: ["signed-private-audio", path],
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from("network-media")
        .createSignedUrl(path, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
    staleTime: 35 * 60 * 1000,
  });
  return url ? (
    <audio className="voice-note" controls preload="none" src={url} />
  ) : (
    <div className="voice-note voice-note-loading">🎙️ …</div>
  );
}

/** Vídeo del muro con URL firmada. */
export function PrivateVideo({ path }: { path: string }) {
  const { data: url = "" } = useQuery({
    queryKey: ["signed-private-video", path],
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from("network-media")
        .createSignedUrl(path, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
    staleTime: 35 * 60 * 1000,
  });
  return url ? (
    <video className="wall-video" controls playsInline preload="metadata" src={url} />
  ) : (
    <div className="wall-video wall-video-loading">🎬 …</div>
  );
}

const VIDEO_MAX_BYTES = 50 * 1024 * 1024;
const VIDEO_TYPES = ["video/mp4", "video/webm", "video/quicktime", "video/x-m4v"];

export function PrivateImage({
  path,
  eager = false,
  backdrop = false,
}: {
  path: string;
  eager?: boolean;
  backdrop?: boolean;
}) {
  const qc = useQueryClient();
  const { data: url = "" } = useQuery({
    queryKey: ["signed-private-image", path],
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from("network-media")
        .createSignedUrl(path, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
    staleTime: 35 * 60 * 1000,
    gcTime: 45 * 60 * 1000,
    refetchOnWindowFocus: true,
    retry: 2,
  });
  return url ? (
    <img
      className={backdrop ? "story-image-bg" : eager ? "post-image story-image" : "post-image"}
      src={url}
      alt={backdrop ? "" : "Compartido dentro de HELVETICA"}
      aria-hidden={backdrop || undefined}
      decoding="async"
      {...(eager ? {} : { width: 700, height: 450 })}
      loading={eager ? "eager" : "lazy"}
      onError={() => void qc.invalidateQueries({ queryKey: ["signed-private-image", path] })}
    />
  ) : null;
}
export async function uploadImage(file: File, scope: string, userId: string) {
  if (
    !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type) ||
    file.size > 10 * 1024 * 1024
  )
    throw new Error("Elige un JPG, PNG, WebP o GIF de menos de 10 MB.");
  const upload = await compressImage(file, 1600, 0.8, true);
  const path = `${scope}/${userId}/${crypto.randomUUID()}`;
  const { error } = await supabase.storage
    .from("network-media")
    .upload(path, upload, { contentType: upload.type });
  if (error) throw error;
  return path;
}
export function Composer({
  confession = false,
  home = false,
}: {
  confession?: boolean;
  home?: boolean;
}) {
  const n = useNetwork();
  const me = n.profiles.find((p) => p.id === n.user.id);
  const [body, setBody] = useState("");
  const category = confession ? "CONFESSIONS" : "GENERAL";
  const [anonymous, setAnonymous] = useState(false);
  const [anonStore, setAnonStore] = useState(false);
  const streak = n.streaks[n.user.id] ?? 0;
  const uses = useStoreUses();
  const anonLeft = summarizeUses(uses.data ?? []).anonLeft;
  const unlocks = useStoreUnlocks();
  const anonUnlocked = unlocks.has("anon");
  const audioUnlocked = unlocks.has("audio");
  const videoUnlocked = unlocks.has("video");
  const [video, setVideo] = useState<File | null>(null);
  const videoRef = useRef<HTMLInputElement>(null);
  const [vidProgress, setVidProgress] = useState<number | null>(null);
  const [vidError, setVidError] = useState<string | null>(null);
  const pickVideo = async (f: File | undefined) => {
    if (!f) return;
    setVidError(null);
    setVidProgress(0);
    try {
      const r = await compressVideo(f, setVidProgress);
      if (r.file.size > VIDEO_MAX_BYTES)
        throw new Error("Sigue pesando demasiado. Prueba con un vídeo más corto.");
      setVideo(r.file);
    } catch (e) {
      setVidError(e instanceof Error ? e.message : "No se pudo preparar el vídeo.");
    } finally {
      setVidProgress(null);
    }
  };
  const videoPreview = useMemo(() => (video ? URL.createObjectURL(video) : null), [video]);
  useEffect(() => () => void (videoPreview && URL.revokeObjectURL(videoPreview)), [videoPreview]);
  const voice = useVoiceRecorder();
  const canAnonStore = !confession && anonUnlocked;
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const qc = useQueryClient();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim() && !voice.blob && !video) return;
    if (voice.recording) return;
    setBusy(true);
    setError("");
    try {
      if (confession && anonymous && file)
        throw new Error("Las confesiones anónimas solo admiten texto para proteger tu identidad.");
      if (anonStore && !confession) {
        if (file)
          throw new Error("Los posts anónimos solo admiten texto para proteger tu identidad.");
        const { error } = await supabase.rpc("store_post_anonymous", { p_body: body.trim() });
        if (error) throw error;
        setBody("");
        setAnonStore(false);
        await qc.invalidateQueries({ queryKey: ["store-uses"] });
        await qc.invalidateQueries({ queryKey: ["network"] });
        return;
      }
      if (voice.blob && (confession || anonStore))
        throw new Error("Las notas de voz no se pueden publicar de forma anónima.");
      if (video && (confession || anonStore))
        throw new Error("Los vídeos no se pueden publicar de forma anónima.");
      if (video && file) throw new Error("Elige una foto o un vídeo, no los dos a la vez.");
      const image_path = file ? await uploadImage(file, "wall", n.user.id) : null;
      let video_path: string | null = null;
      if (video) {
        if (!videoUnlocked) throw new Error("Desbloquea los vídeos en la tienda de rachas.");
        const vType = (video.type || "video/mp4").split(";")[0]!.toLowerCase();
        if (!VIDEO_TYPES.includes(vType))
          throw new Error("Formato no válido. Usa MP4, MOV o WebM.");
        if (video.size > VIDEO_MAX_BYTES) throw new Error("El vídeo pesa más de 50 MB.");
        const vExt = vType === "video/webm" ? "webm" : vType === "video/quicktime" ? "mov" : "mp4";
        video_path = `wall/${n.user.id}/video/${crypto.randomUUID()}.${vExt}`;
        const upv = await supabase.storage
          .from("network-media")
          .upload(video_path, video, { contentType: vType, upsert: false });
        if (upv.error) throw new Error(`No se pudo subir el vídeo: ${upv.error.message}`);
      }
      let audio_path: string | null = null;
      if (voice.blob) {
        audio_path = `wall/${n.user.id}/audio/${crypto.randomUUID()}.${voice.ext}`;
        const audioType = (voice.blob.type || "audio/webm").split(";")[0].toLowerCase();
        const up = await supabase.storage
          .from("network-media")
          .upload(audio_path, voice.blob, { contentType: audioType, upsert: false });
        if (up.error) {
          throw new Error(`No se pudo subir la nota de voz: ${up.error.message}`);
        }
      }
      const { error } = await supabase.from("posts").insert({
        body: body.trim() || (video ? "🎬 Vídeo" : "🎙️ Nota de voz"),
        category,
        anonymous: confession && anonymous,
        image_path,
        audio_path,
        ...(video_path ? { video_path } : {}),
      });
      if (error) throw error;
      setBody("");
      setFile(null);
      setVideo(null);
      voice.reset();
      await qc.invalidateQueries({ queryKey: ["network"] });
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo publicar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form
      className={`composer panel shared-composer ${home ? "home-publish-composer" : ""}`}
      onSubmit={submit}
    >
      <div className="composer-input">
        <Avatar profile={me} />
        <textarea
          aria-label={confession ? "Tu confesión" : "Escribe una publicación"}
          placeholder={
            confession
              ? "Hay cosas que es mejor decir de forma anónima…"
              : "¿Tienes algo en mente? El círculo te escucha."
          }
          value={body}
          onChange={(e) => setBody(e.target.value)}
          maxLength={5000}
          rows={2}
        />
      </div>
      {file && (
        <div className="file-label">
          {file.name}
          <button type="button" aria-label="Quitar imagen" onClick={() => setFile(null)}>
            <X size={14} />
          </button>
        </div>
      )}
      {(voice.recording || voice.url) && (
        <div className="voice-bar">
          {voice.recording ? (
            <>
              <span className="voice-dot" aria-hidden="true" /> Grabando… {voice.seconds}s
              <button type="button" className="secondary-button compact" onClick={voice.stop}>
                <Square size={12} /> PARAR
              </button>
              <button
                type="button"
                className="voice-cancel"
                onClick={voice.reset}
                aria-label="Cancelar"
              >
                <X size={14} />
              </button>
            </>
          ) : (
            <>
              <audio controls src={voice.url ?? undefined} />
              <button
                type="button"
                className="voice-cancel"
                onClick={voice.reset}
                aria-label="Quitar nota de voz"
              >
                <X size={14} />
              </button>
            </>
          )}
        </div>
      )}
      {vidProgress !== null && (
        <p className="form-note" role="status">
          Comprimiendo el vídeo… no cambies de pestaña ni bloquees el móvil.
        </p>
      )}
      {vidError && (
        <p className="form-error" role="alert">
          {vidError}
        </p>
      )}
      {videoPreview && (
        <div className="video-bar">
          <video controls playsInline src={videoPreview} />
          <button
            type="button"
            className="voice-cancel"
            onClick={() => setVideo(null)}
            aria-label="Quitar vídeo"
          >
            <X size={14} />
          </button>
        </div>
      )}
      <div className="composer-bottom composer-actions">
        <input
          ref={videoRef}
          type="file"
          accept="video/mp4,video/webm,video/quicktime,video/x-m4v"
          hidden
          onChange={(e) => {
            void pickVideo(e.target.files?.[0]);
            e.target.value = "";
          }}
        />
        <input
          ref={ref}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          hidden
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        <button
          type="button"
          className="composer-photo"
          aria-label="Añadir foto"
          title="Añadir foto"
          onClick={() => ref.current?.click()}
        >
          <ImagePlus size={16} /> FOTO
        </button>
        {!confession && (
          <button
            type="button"
            className="composer-photo"
            aria-label="Añadir vídeo"
            disabled={!videoUnlocked || Boolean(video) || vidProgress !== null}
            title={
              videoUnlocked
                ? "Subir un vídeo (se comprime solo)"
                : "Desbloquéalo en la tienda de rachas"
            }
            onClick={() => videoRef.current?.click()}
          >
            <Video size={16} />{" "}
            {vidProgress !== null
              ? `COMPRIMIENDO ${Math.round(vidProgress * 100)}%`
              : videoUnlocked
                ? "VÍDEO"
                : "🔒 VÍDEO"}
          </button>
        )}
        {!confession && (
          <button
            type="button"
            className="composer-photo"
            aria-label="Grabar nota de voz"
            disabled={!audioUnlocked || voice.recording || Boolean(voice.blob)}
            title={
              audioUnlocked
                ? "Grabar una nota de voz (máx. 60 s)"
                : "Desbloquéalo en la tienda de rachas"
            }
            onClick={() => void voice.start()}
          >
            <Mic size={16} /> {audioUnlocked ? "VOZ" : "🔒 VOZ"}
          </button>
        )}
        {confession && (
          <label className="anonymous-toggle">
            <input
              type="checkbox"
              checked={anonymous}
              onChange={(e) => setAnonymous(e.target.checked)}
            />{" "}
            ANÓNIMO
          </label>
        )}
        {!confession && (
          <label
            className="anonymous-toggle"
            title={
              !anonUnlocked
                ? "Desbloquéalo en la tienda de rachas"
                : `${anonLeft} de ${ANON_PER_MONTH} este mes`
            }
          >
            <input
              type="checkbox"
              checked={anonStore}
              disabled={!canAnonStore || anonLeft === 0}
              onChange={(e) => setAnonStore(e.target.checked)}
            />{" "}
            {!anonUnlocked ? "🔒 ANÓNIMO · TIENDA" : `ANÓNIMO · ${anonLeft}/${ANON_PER_MONTH}`}
          </label>
        )}
        <button
          className={`primary-button compact ${home ? "home-publish-submit" : ""}`}
          disabled={busy || voice.recording || (!body.trim() && !voice.blob && !video)}
        >
          {busy ? "PUBLICANDO…" : home ? "PUBLICAR" : "SUÉLTALO"}
          <ArrowUpRight size={15} />
        </button>
      </div>
      {error && (
        <p className="form-error" role="alert">
          {error}
        </p>
      )}
    </form>
  );
}
export function PostCard({ post }: { post: Post }) {
  const n = useNetwork();
  const qc = useQueryClient();
  const profile = n.profiles.find((p) => p.id === post.author_id);
  const [share, setShare] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [comment, setComment] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const [tapped, setTapped] = useState(false);
  const [bursts, setBursts] = useState<TapBurst[]>([]);
  const lastTapRef = useRef(0);
  const lastTouchTimeRef = useRef(0);
  const cardRef = useRef<HTMLElement>(null);
  const action = useAction();

  const postReactions = n.reactions.filter((r) => r.post_id === post.id);
  const liked = postReactions.some((r) => r.user_id === n.user.id);
  const givers = postReactions.map((r) =>
    r.user_id === n.user.id
      ? "Tú"
      : `@${n.profiles.find((p) => p.id === r.user_id)?.username ?? "alguien"}`,
  );
  const saved = n.saved.some((s) => s.post_id === post.id);
  const comments = n.comments.filter((c) => c.post_id === post.id);
  const owned = n.owners.some((o) => o.post_id === post.id && o.user_id === n.user.id);

  const me = n.profiles.find((p) => p.id === n.user.id);

  const reactionMutation = useMutation({
    mutationKey: ["reaction", post.id],
    mutationFn: async ({ removing }: { removing: boolean; notifyBody?: string }) => {
      const result = removing
        ? await supabase.from("reactions").delete().eq("post_id", post.id).eq("user_id", n.user.id)
        : await supabase
            .from("reactions")
            .upsert(
              { post_id: post.id, user_id: n.user.id, emoji: "H" },
              { onConflict: "post_id,user_id", ignoreDuplicates: true },
            );
      if (result.error) throw new Error(result.error.message);
    },
    onMutate: async ({ removing }) => {
      await qc.cancelQueries({ queryKey: ["network"] });
      const previous = qc.getQueryData<typeof n>(["network"]);
      qc.setQueryData(["network"], (prev: typeof n | undefined) => {
        if (!prev) return prev;
        const filtered = prev.reactions.filter(
          (r) => !(r.post_id === post.id && r.user_id === n.user.id),
        );
        return {
          ...prev,
          reactions: removing
            ? filtered
            : [...filtered, { post_id: post.id, user_id: n.user.id, emoji: "H" }],
        };
      });
      return { previous };
    },
    onError: (_err, _vars, context) => {
      if (context?.previous) qc.setQueryData(["network"], context.previous);
    },
    onSuccess: (_data, { removing, notifyBody }) => {
      if (!removing && notifyBody) {
        void notifyMember({
          userId: post.author_id,
          actorId: n.user.id,
          body: notifyBody,
        });
      }
    },
    onSettled: () => {
      if (qc.isMutating({ mutationKey: ["reaction", post.id] }) <= 1) {
        void qc.invalidateQueries({ queryKey: ["network"] });
      }
    },
  });

  function giveH(removing: boolean) {
    reactionMutation.mutate({
      removing,
      notifyBody: `@${me?.username ?? "alguien"} le dio H a ${post.anonymous ? "tu confesión" : "tu publicación"}`,
    });
  }

  function triggerTapTap(clientX: number, clientY: number) {
    const rect = cardRef.current?.getBoundingClientRect();
    const x = rect ? clientX - rect.left : 120;
    const y = rect ? clientY - rect.top : 100;
    const id = Date.now() + Math.random();

    setBursts((prev) => [...prev, { id, x, y }]);
    setTapped(true);
    window.setTimeout(() => setTapped(false), 180);
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((b) => b.id !== id));
    }, 850);

    // El doble toque solo da H; para quitarla está el botón.
    if (!liked) giveH(false);
  }

  function isInteractiveTarget(target: EventTarget | null) {
    return (
      target instanceof Element &&
      Boolean(target.closest("button, a, input, textarea, select, label"))
    );
  }

  return (
    <article
      ref={cardRef}
      className={`post-card panel feed-post-card ${tapped ? "is-tapped" : ""} ${isResolutionPost(post) ? "post-gold" : ""}`}
      onDoubleClick={(e) => {
        if (Date.now() - lastTouchTimeRef.current < 700) return;
        if (isInteractiveTarget(e.target)) return;
        triggerTapTap(e.clientX, e.clientY);
      }}
      onTouchEnd={(e) => {
        lastTouchTimeRef.current = Date.now();
        if (isInteractiveTarget(e.target)) return;
        const now = Date.now();
        if (now - lastTapRef.current < 300 && e.changedTouches[0]) {
          lastTapRef.current = 0;
          triggerTapTap(e.changedTouches[0].clientX, e.changedTouches[0].clientY);
        } else {
          lastTapRef.current = now;
        }
      }}
    >
      {bursts.map((burst) => (
        <span
          key={burst.id}
          className="tap-burst"
          style={{ left: burst.x, top: burst.y }}
          aria-hidden="true"
        >
          <b className="h-mark h-burst">H</b>
        </span>
      ))}
      <header>
        <Avatar profile={profile} />
        <div className="post-author">
          <b>
            {post.anonymous ? (
              "ANÓNIMO"
            ) : (
              <button
                type="button"
                className="post-author-btn"
                onClick={() => post.author_id && openMemberProfile(post.author_id)}
              >
                {profile?.display_name || profile?.username}
              </button>
            )}{" "}
            {!post.anonymous && <StreakBadge userId={post.author_id} />}
          </b>
          <span>
            {post.anonymous ? "Identidad protegida" : `@${profile?.username}`} <i>·</i>{" "}
            {new Date(post.created_at).toLocaleDateString("es-ES", {
              day: "numeric",
              month: "short",
            })}
          </span>
        </div>
        {isResolutionPost(post) && <span className="gold-tag">✦ PROPÓSITO 2027</span>}
        {owned && !isResolutionPost(post) && (
          <button
            className="icon-button"
            aria-label="Eliminar tu publicación"
            onClick={() => {
              if (window.confirm("¿Eliminar esta publicación?"))
                action.mutate(() =>
                  supabase.from("posts").update({ deleted: true }).eq("id", post.id),
                );
            }}
          >
            <Trash2 size={14} />
          </button>
        )}
      </header>
      <p className="post-body">{post.body}</p>
      {post.image_path && <PrivateImage path={post.image_path} />}
      {post.audio_path && <PrivateAudio path={post.audio_path} />}
      {post.video_path && <PrivateVideo path={post.video_path} />}
      {givers.length > 0 && (
        <p className="h-givers">
          <b className="h-mark">H</b> de {givers.join(", ")}
        </p>
      )}
      <div className="post-actions feed-post-actions">
        <button
          type="button"
          aria-label={liked ? "Quitar tu H" : "Dar H"}
          aria-pressed={liked}
          disabled={reactionMutation.isPending}
          onClick={() => giveH(liked)}
          className={`post-reaction-button feed-reaction-button ${liked ? "selected" : ""}`}
        >
          <span className="post-reaction-pop">
            <b className="h-mark">H</b>
          </span>
          <span className="post-reaction-count">{postReactions.length}</span>
        </button>
        <button aria-label="Mostrar comentarios" onClick={() => setExpanded(!expanded)}>
          <MessageCircle size={16} />
          {comments.length}
        </button>
        <button
          aria-label="Compartir dentro de la red"
          onClick={() => {
            setShare(!share);
          }}
        >
          <ArrowUpRight size={16} /> COMPARTIR
        </button>
        <button
          className={`save-post ${saved ? "selected" : ""}`}
          aria-label={saved ? "Quitar de guardados" : "Guardar publicación"}
          onClick={() =>
            action.mutate(() =>
              saved
                ? supabase
                    .from("saved_posts")
                    .delete()
                    .eq("post_id", post.id)
                    .eq("user_id", n.user.id)
                : supabase.from("saved_posts").insert({ post_id: post.id, user_id: n.user.id }),
            )
          }
        >
          <Bookmark size={16} fill={saved ? "currentColor" : "none"} />
        </button>
      </div>
      {share && (
        <div className="share-options">
          <span>COMPARTIR EN UNA CONVERSACIÓN PRIVADA</span>
          {n.conversations
            .filter((c) =>
              n.membership.some((m) => m.conversation_id === c.id && m.user_id === n.user.id),
            )
            .map((c) => (
              <button
                key={c.id}
                onClick={() =>
                  action.mutate(
                    () =>
                      supabase.from("messages").insert({
                        conversation_id: c.id,
                        user_id: n.user.id,
                        body: `Compartido desde el muro:\n${post.body}`,
                      }),
                    { onSuccess: () => setShare(false) },
                  )
                }
              >
                {c.name}
                <Send size={12} />
              </button>
            ))}
          {!n.conversations.length && (
            <Link to="/chats">Create a conversation to share this post.</Link>
          )}
        </div>
      )}
      {expanded && (
        <div className="comments">
          {comments.map((c) => (
            <div className={`comment ${c.parent_id ? "comment-reply" : ""}`} key={c.id}>
              <Avatar profile={n.profiles.find((p) => p.id === c.user_id)} size="small" />
              <div>
                <b>@{n.profiles.find((p) => p.id === c.user_id)?.username}</b>
                {c.parent_id && (
                  <span className="reply-context">
                    Respondiendo a @
                    {
                      n.profiles.find(
                        (p) =>
                          p.id === comments.find((parent) => parent.id === c.parent_id)?.user_id,
                      )?.username
                    }
                  </span>
                )}
                <p>{c.body}</p>
                <button className="comment-reply-button" onClick={() => setReplyTo(c.id)}>
                  RESPONDER
                </button>
              </div>
              {c.user_id === n.user.id && (
                <button
                  className="icon-button"
                  aria-label="Eliminar comentario"
                  onClick={() =>
                    action.mutate(() => supabase.from("comments").delete().eq("id", c.id))
                  }
                >
                  <Trash2 size={12} />
                </button>
              )}
            </div>
          ))}
          {replyTo && (
            <div className="reply-label">
              Respondiendo a @
              {
                n.profiles.find((p) => p.id === comments.find((c) => c.id === replyTo)?.user_id)
                  ?.username
              }
              <button
                aria-label="Cancelar respuesta al comentario"
                onClick={() => setReplyTo(null)}
              >
                <X size={12} />
              </button>
            </div>
          )}
          <form
            className="comment-form"
            onSubmit={(e) => {
              e.preventDefault();
              const text = comment.trim();
              if (!text) return;
              const parentComment = replyTo ? comments.find((c) => c.id === replyTo) : undefined;
              const snippet = text.length > 52 ? `${text.slice(0, 52)}…` : text;
              action.mutate(
                () =>
                  supabase.from("comments").insert({
                    post_id: post.id,
                    user_id: n.user.id,
                    body: text,
                    parent_id: replyTo,
                  }),
                {
                  onSuccess: () => {
                    void notifyMember({
                      userId: post.author_id,
                      actorId: n.user.id,
                      body: `@${me?.username ?? "alguien"} comentó en ${post.anonymous ? "tu confesión" : "tu publicación"}: «${snippet}»`,
                    });
                    if (parentComment && parentComment.user_id !== post.author_id) {
                      void notifyMember({
                        userId: parentComment.user_id,
                        actorId: n.user.id,
                        body: `@${me?.username ?? "alguien"} respondió a tu comentario: «${snippet}»`,
                      });
                    }
                    setComment("");
                    setReplyTo(null);
                  },
                },
              );
            }}
          >
            <input
              aria-label="Escribe un comentario"
              placeholder="Que siga la conversación…"
              value={comment}
              onChange={(e) => setComment(e.target.value)}
              maxLength={2000}
            />
            <button aria-label="Enviar comentario" disabled={action.isPending || !comment.trim()}>
              <Send size={16} />
            </button>
          </form>
        </div>
      )}
      {action.error && (
        <p className="form-error" role="alert">
          {action.error.message}
        </p>
      )}
    </article>
  );
}
export function Wall({ confession = false }: { confession?: boolean }) {
  const n = useNetwork();
  const search = useSearch({ strict: false });
  const q = typeof search["q"] === "string" ? search["q"] : "";
  const category = typeof search["category"] === "string" ? search["category"] : "ALL";
  const sort = typeof search["sort"] === "string" ? search["sort"] : "latest";
  const saved = search["saved"] === true;
  const navigate = useNavigate();
  function filter(key: string, value: string | boolean) {
    navigate({
      to: confession ? "/confessions" : "/wall",
      search: { q, category, sort, saved, [key]: value },
    });
  }
  const posts = n.posts
    .filter(
      (p) =>
        (confession ? p.category === "CONFESSIONS" : p.category !== "CONFESSIONS") &&
        (category === "ALL" ||
          (category === "MEDIA"
            ? Boolean(p.image_path)
            : category === "PROPOSITOS"
              ? isResolutionPost(p)
              : p.category === category)) &&
        p.body.toLowerCase().includes(q.toLowerCase()) &&
        (!saved || n.saved.some((s) => s.post_id === p.id)),
    )
    .sort((a, b) =>
      sort === "popular"
        ? n.reactions.filter((r) => r.post_id === b.id).length -
          n.reactions.filter((r) => r.post_id === a.id).length
        : sort === "comments"
          ? n.comments.filter((c) => c.post_id === b.id).length -
            n.comments.filter((c) => c.post_id === a.id).length
          : 0,
    );
  return (
    <>
      <SectionTitle
        title={confession ? "SIN NOMBRES. SIN FILTRO." : "EL MURO."}
        description={
          confession
            ? "Lo que solo puedes contarle a tu círculo."
            : "Lo bueno, lo malo y lo que nadie más debería saber."
        }
      />
      <section className="wall-showcase" aria-label="El muro de HELVETICA">
        <div className="wall-showcase-top">
          <span>HELVETICA SOCIAL CLUB</span>
          <span>EST. 2026 · SOLO TU CÍRCULO</span>
        </div>
        <div className="wall-showcase-title">
          <h2>
            LO QUE
            <br />
            <i>ESTÁ PASANDO.</i>
          </h2>
          <div className="wall-showcase-stamp">
            <b>{posts.length.toString().padStart(2, "0")}</b>
            <span>
              EN EL
              <br />
              MURO
            </span>
          </div>
        </div>
        <div className="wall-showcase-bottom">
          <span>HISTORIAS REALES. GENTE REAL.</span>
          <span>{n.profiles.length} PERSONAS · UNA RED</span>
        </div>
        <div className="wall-showcase-ticker" aria-hidden="true">
          <div>
            <span>PUBLICA · REACCIONA · COMENTA · COMPARTE · </span>
            <span>PUBLICA · REACCIONA · COMENTA · COMPARTE · </span>
          </div>
        </div>
      </section>
      <div className="wall-layout">
        <div>
          <Composer confession={confession} />
          <div className="feed-toolbar">
            <div className="feed-search">
              <Search size={14} />
              <input
                aria-label="Buscar publicaciones"
                placeholder="Buscar en el muro…"
                value={q}
                onChange={(e) => filter("q", e.target.value)}
              />
            </div>
            <select
              aria-label="Ordenar publicaciones"
              value={sort}
              onChange={(e) => filter("sort", e.target.value)}
            >
              <option value="latest">Más recientes</option>
              <option value="popular">Más populares</option>
              <option value="comments">Más comentadas</option>
            </select>
          </div>
          <div className="filter-tabs">
            {(confession ? ["ALL", "CONFESSIONS"] : ["ALL", "MEDIA", "PROPOSITOS"]).map((c) => (
              <button
                key={c}
                className={c === category ? "active" : ""}
                onClick={() => filter("category", c)}
              >
                {networkLabel(c)}
              </button>
            ))}
            <button className={saved ? "active" : ""} onClick={() => filter("saved", !saved)}>
              <Bookmark size={12} /> GUARDADOS
            </button>
          </div>
          {category === "MEDIA" && (
            <div className="media-gallery">
              {posts.map(
                (p) =>
                  p.image_path && (
                    <figure key={p.id}>
                      <PrivateImage path={p.image_path} />
                      <figcaption>{p.body}</figcaption>
                    </figure>
                  ),
              )}
            </div>
          )}
          {category !== "MEDIA" && posts.map((p) => <PostCard key={p.id} post={p} />)}
          {!posts.length && (
            <Empty
              icon={confession ? EyeOff : MessageCircle}
              title={confession ? "TU SECRETO ESTÁ A SALVO AQUÍ." : "EL MURO ES TUYO."}
              detail={
                q || saved
                  ? "No hay publicaciones que coincidan con esta vista."
                  : "Todavía no hay publicaciones. Sé quien dé el primer paso."
              }
            />
          )}
        </div>
        <aside className="wall-aside">
          <div className="panel circle-note">
            <span className="section-code">EL CÓDIGO DEL CÍRCULO</span>
            <h3>
              SIN CAPTURAS.
              <br />
              SIN EXTRAÑOS.
              <br />
              <span>SIN EXCEPCIONES.</span>
            </h3>
            <p>
              This is our space. Respect the people in it. Lo que pasa en HELVETICA stays in Este es
              nuestro espacio. Respeta a quienes están aquí. Lo que pasa en HELVETICA se queda en
              HELVETICA.
            </p>
            <LockMark />
          </div>
          <div className="panel">
            <div className="panel-heading">
              DENTRO DEL CÍRCULO <span>09</span>
            </div>
            <div className="avatar-row">
              {n.profiles.map((p) => (
                <Link to="/members" key={p.id} aria-label={`Ver a ${p.username}`}>
                  <Avatar profile={p} size="small" />
                </Link>
              ))}
            </div>
          </div>
        </aside>
      </div>
    </>
  );
}
function LockMark() {
  return (
    <div className="circle-nine">
      9<span>MIEMBROS. UNA RED.</span>
    </div>
  );
}
