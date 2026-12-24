import { memo, useState } from "react";
import { createPortal } from "react-dom";
import { Link } from "@tanstack/react-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import {
  Bell,
  Bookmark,
  Heart,
  ImagePlus,
  MessageCircle,
  MoreVertical,
  Plus,
  Repeat2,
  Search,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import type { Post } from "@/lib/network";
import { Avatar, Empty, openMemberProfile, useNetwork } from "./shell";
import { PrivateImage } from "./wall";
import { StoryViewer, useStories, useToday } from "./mobile-home";
import "./shi-home.css";

function ago(iso: string) {
  const s = Math.max(1, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (s < 3600) return `${Math.max(1, Math.round(s / 60))}min`;
  if (s < 86400) return `${Math.round(s / 3600)}h`;
  return `${Math.round(s / 86400)}d`;
}
const count = (n: number) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

const ShiPost = memo(function ShiPost({ post }: { post: Post }) {
  const n = useNetwork();
  const qc = useQueryClient();
  const profile = n.profiles.find((p) => p.id === post.author_id);
  const reactions = n.reactions.filter((r) => r.post_id === post.id);
  const liked = reactions.some((r) => r.user_id === n.user.id);
  const comments = n.comments.filter((c) => c.post_id === post.id).length;
  const saved = n.saved.some((s) => s.post_id === post.id);
  const like = useMutation({
    mutationFn: async () => {
      const r = liked
        ? await supabase.from("reactions").delete().eq("post_id", post.id).eq("user_id", n.user.id)
        : await supabase
            .from("reactions")
            .upsert(
              { post_id: post.id, user_id: n.user.id, emoji: "H" },
              { onConflict: "post_id,user_id", ignoreDuplicates: true },
            );
      if (r.error) throw new Error(r.error.message);
    },
    onSettled: () => qc.invalidateQueries({ queryKey: ["network"] }),
  });
  return (
    <article className="shi-post">
      <header>
        <button
          type="button"
          className="shi-post-avatar"
          onClick={() => post.author_id && !post.anonymous && openMemberProfile(post.author_id)}
        >
          <Avatar profile={post.anonymous ? undefined : profile} />
        </button>
        <div className="shi-post-who">
          <b>
            {post.anonymous ? "Anónimo" : profile?.display_name || profile?.username}
            <small>{ago(post.created_at)} ago</small>
          </b>
          <span>{post.anonymous ? "identidad protegida" : `@${profile?.username}`}</span>
        </div>
        <Link to="/wall" className="shi-kebab" aria-label="Ver en el muro">
          <MoreVertical size={20} />
        </Link>
      </header>
      <p>{post.body}</p>
      {post.image_path && (
        <div className="shi-media">
          <PrivateImage path={post.image_path} />
        </div>
      )}
      <footer>
        <button
          type="button"
          data-on={liked || undefined}
          onClick={() => like.mutate()}
          aria-pressed={liked}
        >
          <Heart size={22} fill={liked ? "currentColor" : "none"} /> {count(reactions.length)}
        </button>
        <Link to="/wall">
          <MessageCircle size={22} /> {count(comments)}
        </Link>
        <Link to="/wall">
          <Repeat2 size={22} />
        </Link>
        <span className="shi-spacer" />
        <Link to="/wall" data-on={saved || undefined} aria-label="Guardados">
          <Bookmark size={21} fill={saved ? "currentColor" : "none"} />
        </Link>
      </footer>
    </article>
  );
});

export function ShiHome() {
  const n = useNetwork();
  const today = useToday();
  const stories = useStories(today);
  const [open, setOpen] = useState<number | null>(null);
  const me = n.profiles.find((p) => p.id === n.user.id);
  const others = n.profiles.filter((p) => p.id !== n.user.id).slice(0, 3);
  const unread = n.notifications.some((x) => !x.read);
  const posts = n.posts.filter((p) => p.category !== "CONFESSIONS").slice(0, 12);
  const tiles = stories
    .map((s, i) => ({ s, i }))
    .filter(({ s }) => s.dump || s.note || s.snaps.length);
  return (
    <div className="shi-home">
      <header className="shi-top">
        <Link to="/home" className="shi-logo">
          HELVETICA<sup>®</sup>
        </Link>
        <div className="shi-top-right">
          <span className="shi-stack" aria-hidden="true">
            {others.map((p) => (
              <Avatar key={p.id} profile={p} />
            ))}
          </span>
          <Link to="/wall" className="shi-plus" aria-label="Nueva publicación">
            <Plus size={24} strokeWidth={2.6} />
          </Link>
          <button
            type="button"
            className="shi-icon"
            aria-label="Buscar"
            onClick={() =>
              window.dispatchEvent(new KeyboardEvent("keydown", { key: "k", metaKey: true }))
            }
          >
            <Search size={24} />
          </button>
          <Link to="/notifications" className="shi-icon" aria-label="Notificaciones">
            <Bell size={24} fill="currentColor" />
            {unread && <i />}
          </Link>
        </div>
      </header>

      <ul className="shi-moods" aria-label="Moods del círculo">
        <li>
          <Link to="/dump" className="shi-mood shi-mood-add">
            <span className="shi-ring">
              <Avatar profile={me} />
            </span>
            <ImagePlus size={28} />
          </Link>
          <b>
            <Plus size={14} strokeWidth={3} /> Añadir
          </b>
        </li>
        {tiles.map(({ s, i }) => (
          <li key={s.profile.id}>
            <button type="button" className="shi-mood" onClick={() => setOpen(i)}>
              {s.dump ? (
                <PrivateImage path={s.dump.image_path} eager />
              ) : s.snaps[0] ? (
                <PrivateImage path={s.snaps[0].image_path} eager />
              ) : (
                <span className="shi-mood-note">♪</span>
              )}
              <span className="shi-ring">
                <Avatar profile={s.profile} />
              </span>
            </button>
            <b>
              {s.profile.id === n.user.id ? "Tú" : s.profile.display_name || s.profile.username}
            </b>
          </li>
        ))}
      </ul>

      <section className="shi-feed" aria-label="Publicaciones">
        {posts.map((p) => (
          <ShiPost key={p.id} post={p} />
        ))}
        {!posts.length && (
          <Empty icon={MessageCircle} title="Aquí empieza todo" detail="Publica lo primero." />
        )}
      </section>

      {open !== null &&
        createPortal(
          <StoryViewer
            stories={stories}
            index={open}
            today={today}
            onIndex={setOpen}
            onClose={() => setOpen(null)}
          />,
          document.querySelector(".network-app") ?? document.body,
        )}
    </div>
  );
}
