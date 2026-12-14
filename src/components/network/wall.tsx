import { networkLabel } from "@/lib/network-labels";
import { useState, useRef, useEffect } from "react";
import { useQueryClient, useMutation, useQuery } from "@tanstack/react-query";
import { useNavigate, useSearch, Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  Heart,
  MessageCircle,
  Bookmark,
  ImagePlus,
  Send,
  Trash2,
  Plus,
  Search,
  EyeOff,
  X,
  SmilePlus,
  ThumbsUp,
  Laugh,
  Sparkles,
  Frown,
  Flame,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { type Post } from "@/lib/network";
import { notifyMember } from "@/lib/pwa-notifications";
import { Avatar, StreakBadge, useNetwork, Empty, SectionTitle, openMemberProfile } from "./shell";

const POST_REACTIONS = [
  { key: "❤️", label: "Me encanta", Icon: Heart },
  { key: "👍", label: "Me gusta", Icon: ThumbsUp },
  { key: "😂", label: "Me divierte", Icon: Laugh },
  { key: "😮", label: "Me asombra", Icon: Sparkles },
  { key: "😢", label: "Me entristece", Icon: Frown },
  { key: "🔥", label: "Fuego", Icon: Flame },
] as const;

function ReactionIcon({
  reactionKey,
  size = 15,
  filled = false,
}: {
  reactionKey?: string | undefined;
  size?: number;
  filled?: boolean;
}) {
  const match = POST_REACTIONS.find((r) => r.key === reactionKey) ?? POST_REACTIONS[0];
  const Icon = match.Icon;
  return <Icon size={size} fill={filled ? "currentColor" : "none"} />;
}

type TapBurst = {
  id: number;
  x: number;
  y: number;
  emoji: string;
  removing: boolean;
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
export function PrivateImage({ path }: { path: string }) {
  const { data: url = "" } = useQuery({
    queryKey: ["signed-private-image", path],
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from("network-media")
        .createSignedUrl(path, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
    staleTime: 50 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
  return url ? (
    <img
      className="post-image"
      src={url}
      alt="Compartido dentro de HELVETICA"
      decoding="async"
      width={700}
      height={450}
      loading="lazy"
    />
  ) : null;
}
export async function uploadImage(file: File, scope: string, userId: string) {
  if (
    !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type) ||
    file.size > 10 * 1024 * 1024
  )
    throw new Error("Elige un JPG, PNG, WebP o GIF de menos de 10 MB.");
  const path = `${scope}/${userId}/${crypto.randomUUID()}`;
  const { error } = await supabase.storage.from("network-media").upload(path, file);
  if (error) throw error;
  return path;
}
export function Composer({ confession = false }: { confession?: boolean }) {
  const n = useNetwork();
  const me = n.profiles.find((p) => p.id === n.user.id);
  const [body, setBody] = useState("");
  const category = confession ? "CONFESSIONS" : "GENERAL";
  const [anonymous, setAnonymous] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const ref = useRef<HTMLInputElement>(null);
  const qc = useQueryClient();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (!body.trim()) return;
    setBusy(true);
    setError("");
    try {
      if (confession && anonymous && file)
        throw new Error("Las confesiones anónimas solo admiten texto para proteger tu identidad.");
      const image_path = file ? await uploadImage(file, "wall", n.user.id) : null;
      const { error } = await supabase
        .from("posts")
        .insert({ body: body.trim(), category, anonymous: confession && anonymous, image_path });
      if (error) throw error;
      setBody("");
      setFile(null);
      await qc.invalidateQueries({ queryKey: ["network"] });
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo publicar.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <form className="composer panel" onSubmit={submit}>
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
      <div className="composer-bottom">
        <input
          ref={ref}
          type="file"
          accept="image/png,image/jpeg,image/webp,image/gif"
          hidden
          onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        />
        <button type="button" className="composer-photo" onClick={() => ref.current?.click()}>
          <ImagePlus size={16} /> FOTO
        </button>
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
        <button className="primary-button compact" disabled={busy || !body.trim()}>
          {busy ? "PUBLICANDO…" : "SUÉLTALO"}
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
  const [pickerOpen, setPickerOpen] = useState(false);
  const [tapped, setTapped] = useState(false);
  const [bursts, setBursts] = useState<TapBurst[]>([]);
  const [extraCounts, setExtraCounts] = useState<Record<string, number>>(() => {
    if (typeof window === "undefined") return {};
    try {
      const raw = window.localStorage.getItem(`helvetica-reactions-${post.id}`);
      return raw ? (JSON.parse(raw) as Record<string, number>) : {};
    } catch {
      return {};
    }
  });
  const lastTapRef = useRef(0);
  const lastTouchTimeRef = useRef(0);
  const cardRef = useRef<HTMLElement>(null);
  const pickerRef = useRef<HTMLDivElement>(null);
  const action = useAction();

  useEffect(() => {
    if (!pickerOpen) return;
    const onPointerDown = (e: PointerEvent) => {
      if (pickerRef.current && !pickerRef.current.contains(e.target as Node)) {
        setPickerOpen(false);
      }
    };
    window.addEventListener("pointerdown", onPointerDown);
    return () => window.removeEventListener("pointerdown", onPointerDown);
  }, [pickerOpen]);

  const postReactions = n.reactions.filter((r) => r.post_id === post.id);
  const myReaction = postReactions.find((r) => r.user_id === n.user.id);
  const liked = Boolean(myReaction) || Object.values(extraCounts).some((c) => c > 0);
  const saved = n.saved.some((s) => s.post_id === post.id);
  const comments = n.comments.filter((c) => c.post_id === post.id);
  const owned = n.owners.some((o) => o.post_id === post.id && o.user_id === n.user.id);

  const reactionCounts = postReactions.reduce<Record<string, number>>((acc, r) => {
    const key = r.emoji || "❤️";
    acc[key] = (acc[key] ?? 0) + 1;
    return acc;
  }, {});
  for (const [emoji, extra] of Object.entries(extraCounts)) {
    if (extra > 0) {
      reactionCounts[emoji] = (reactionCounts[emoji] ?? 0) + extra;
    }
  }
  const reactionEntries = Object.entries(reactionCounts).sort((a, b) => b[1] - a[1]);
  const reactions = reactionEntries.reduce((sum, [, count]) => sum + count, 0);

  const me = n.profiles.find((p) => p.id === n.user.id);

  const reactionMutation = useMutation({
    mutationKey: ["reaction", post.id],
    mutationFn: async ({
      emoji,
      removing,
    }: {
      emoji: string;
      removing: boolean;
      notifyBody?: string;
    }) => {
      const result = removing
        ? await supabase.from("reactions").delete().eq("post_id", post.id).eq("user_id", n.user.id)
        : await supabase
            .from("reactions")
            .upsert(
              { post_id: post.id, user_id: n.user.id, emoji },
              { onConflict: "post_id,user_id" },
            );
      if (result.error) throw new Error(result.error.message);
    },
    onMutate: async ({ emoji, removing }) => {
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
            : [...filtered, { post_id: post.id, user_id: n.user.id, emoji }],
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

  function bumpExtra(emoji: string) {
    setExtraCounts((prev) => {
      const next = { ...prev, [emoji]: (prev[emoji] ?? 0) + 1 };
      try {
        window.localStorage.setItem(`helvetica-reactions-${post.id}`, JSON.stringify(next));
      } catch {
        // Ignore storage quota errors
      }
      return next;
    });
  }

  function applyReaction(emoji: string) {
    setPickerOpen(false);
    bumpExtra(emoji);
    reactionMutation.mutate({
      emoji,
      removing: false,
      notifyBody: `@${me?.username ?? "alguien"} reaccionó con ${emoji} a ${post.anonymous ? "tu confesión" : "tu publicación"}`,
    });
  }

  function triggerTapTap(clientX: number, clientY: number) {
    const rect = cardRef.current?.getBoundingClientRect();
    const x = rect ? clientX - rect.left : 120;
    const y = rect ? clientY - rect.top : 100;
    const id = Date.now() + Math.random();

    setBursts((prev) => [...prev, { id, x, y, emoji: "❤️", removing: false }]);
    setTapped(true);
    window.setTimeout(() => setTapped(false), 180);
    window.setTimeout(() => {
      setBursts((prev) => prev.filter((b) => b.id !== id));
    }, 850);

    bumpExtra("❤️");
    reactionMutation.mutate({
      emoji: "❤️",
      removing: false,
      notifyBody: `@${me?.username ?? "alguien"} le dio taptap ❤️ a ${post.anonymous ? "tu confesión" : "tu publicación"}`,
    });
  }

  function isInteractiveTarget(target: EventTarget | null) {
    return (
      target instanceof Element &&
      Boolean(target.closest("button, a, input, textarea, select, label, .reaction-picker"))
    );
  }

  return (
    <article
      ref={cardRef}
      className={`post-card panel ${tapped ? "is-tapped" : ""} ${pickerOpen ? "has-picker" : ""}`}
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
          className={`tap-burst ${burst.removing ? "is-removing" : ""}`}
          style={{ left: burst.x, top: burst.y }}
          aria-hidden="true"
        >
          <ReactionIcon reactionKey={burst.emoji} size={32} filled />
          <small>{burst.removing ? "-1" : "+1"}</small>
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
        {owned && (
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
      {reactionEntries.length > 0 && (
        <div className="post-reaction-summary" aria-label="Reacciones del post">
          {reactionEntries.map(([emoji, count]) => (
            <button
              key={emoji}
              type="button"
              className={`reaction-chip ${myReaction?.emoji === emoji || (!myReaction?.emoji && liked && emoji === "❤️") ? "active" : ""}`}
              onClick={() => applyReaction(emoji)}
            >
              <ReactionIcon reactionKey={emoji} size={13} filled />
              <b>{count}</b>
            </button>
          ))}
        </div>
      )}
      <div className="post-actions">
        <div className="reaction-control" ref={pickerRef}>
          {pickerOpen && (
            <div className="reaction-picker" role="toolbar" aria-label="Elegir reacción">
              {POST_REACTIONS.map((item, idx) => (
                <button
                  key={item.key}
                  type="button"
                  style={{ animationDelay: `${idx * 24}ms` }}
                  className={myReaction?.emoji === item.key ? "selected" : ""}
                  aria-label={item.label}
                  title={item.label}
                  onClick={() => applyReaction(item.key)}
                >
                  <item.Icon
                    size={18}
                    fill={myReaction?.emoji === item.key ? "currentColor" : "none"}
                  />
                </button>
              ))}
            </div>
          )}
          <button
            className={liked ? "selected" : ""}
            aria-label="Reaccionar a la publicación"
            onClick={() => applyReaction(myReaction?.emoji || "❤️")}
          >
            <ReactionIcon reactionKey={myReaction?.emoji} size={16} filled={liked} />
            {reactions}
          </button>
          <button
            type="button"
            className={`reaction-more-btn ${pickerOpen ? "selected" : ""}`}
            aria-label="Más reacciones"
            aria-expanded={pickerOpen}
            onClick={() => setPickerOpen((open) => !open)}
          >
            <SmilePlus size={15} />
          </button>
        </div>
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
          (category === "MEDIA" ? Boolean(p.image_path) : p.category === category)) &&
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
            {(confession ? ["ALL", "CONFESSIONS"] : ["ALL", "MEDIA"]).map((c) => (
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
