import { networkLabel } from "@/lib/network-labels";
import { useState, useRef, useEffect } from "react";
import { useQueryClient, useMutation } from "@tanstack/react-query";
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
  Flame,
  EyeOff,
  X,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { CATEGORIES, type Post } from "@/lib/network";
import { Avatar, useNetwork, Empty, SectionTitle } from "./shell";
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
  const [url, setUrl] = useState("");
  useEffect(() => {
    let active = true;
    supabase.storage
      .from("network-media")
      .createSignedUrl(path, 3600)
      .then(({ data }) => {
        if (active) setUrl(data?.signedUrl ?? "");
      });
    return () => {
      active = false;
    };
  }, [path]);
  return url ? (
    <img
      className="post-image"
      src={url}
      alt="Compartido dentro de HELVETICA"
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
  const [category, setCategory] = useState(confession ? "CONFESSIONS" : "GENERAL");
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
        {confession ? (
          <label className="anonymous-toggle">
            <input
              type="checkbox"
              checked={anonymous}
              onChange={(e) => setAnonymous(e.target.checked)}
            />{" "}
            ANÓNIMO
          </label>
        ) : (
          <select
            aria-label="Categoría de la publicación"
            value={category}
            onChange={(e) => setCategory(e.target.value)}
          >
            {CATEGORIES.filter((c) => c !== "CONFESSIONS").map((c) => (
              <option key={c} value={c}>{networkLabel(c)}</option>
            ))}
          </select>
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
  const profile = n.profiles.find((p) => p.id === post.author_id);
  const [share, setShare] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [comment, setComment] = useState("");
  const [replyTo, setReplyTo] = useState<string | null>(null);
  const action = useAction();
  const liked = n.reactions.some((r) => r.post_id === post.id && r.user_id === n.user.id);
  const saved = n.saved.some((s) => s.post_id === post.id);
  const reactions = n.reactions.filter((r) => r.post_id === post.id).length;
  const comments = n.comments.filter((c) => c.post_id === post.id);
  const owned = n.owners.some((o) => o.post_id === post.id && o.user_id === n.user.id);
  return (
    <article className="post-card panel">
      <header>
        <Avatar profile={profile} />
        <div className="post-author">
          <b>{post.anonymous ? "ANÓNIMO" : profile?.display_name || profile?.username}</b>
          <span>
            {post.anonymous ? "Identidad protegida" : `@${profile?.username}`} <i>·</i>{" "}
            {new Date(post.created_at).toLocaleDateString("es-ES", {
              day: "numeric",
              month: "short",
            })}
          </span>
        </div>
        <span
          className={`category-badge ${post.category === "TEA" || post.category === "BREAKING" ? "hot" : ""}`}
        >
          {post.category === "TEA" && <Flame size={10} />} {networkLabel(post.category)}
        </span>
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
      <div className="post-actions">
        <button
          className={liked ? "selected" : ""}
          aria-label="Reaccionar a la publicación"
          onClick={() =>
            action.mutate(() =>
              liked
                ? supabase
                    .from("reactions")
                    .delete()
                    .eq("post_id", post.id)
                    .eq("user_id", n.user.id)
                : supabase.from("reactions").insert({ post_id: post.id, user_id: n.user.id }),
            )
          }
        >
          <Heart size={16} fill={liked ? "currentColor" : "none"} />
          {reactions}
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
              <button aria-label="Cancelar respuesta al comentario" onClick={() => setReplyTo(null)}>
                <X size={12} />
              </button>
            </div>
          )}
          <form
            className="comment-form"
            onSubmit={(e) => {
              e.preventDefault();
              if (comment.trim())
                action.mutate(
                  () =>
                    supabase
                      .from("comments")
                      .insert({
                        post_id: post.id,
                        user_id: n.user.id,
                        body: comment.trim(),
                        parent_id: replyTo,
                      }),
                  {
                    onSuccess: () => {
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
            {(confession
              ? ["ALL", "CONFESSIONS"]
              : ["ALL", "GENERAL", "TEA", "BREAKING", "RANDOM", "HOT TOPICS", "MEDIA"]
            ).map((c) => (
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
              This is our space. Respect the people in it. Lo que pasa en HELVETICA stays in
Este es nuestro espacio. Respeta a quienes están aquí. Lo que pasa en HELVETICA se queda en HELVETICA.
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
