import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Users, ArrowUpRight, X, Lock } from "lucide-react";
import { type Profile } from "@/lib/network";
import { useNetwork, Avatar, SectionTitle } from "./shell";
import { PostCard } from "./wall";
export function MembersPage() {
  const n = useNetwork();
  const [selected, setSelected] = useState<Profile | null>(null);
  return (
    <>
      <SectionTitle
        title="NINE IDENTITIES."
        description="No followers. No strangers. Just the people who know."
      />
      <div className="members-banner">
        <Users size={18} />
        <span>THE CIRCLE IS CLOSED.</span>
        <span>09 / 09 MEMBERS</span>
        <Lock size={13} />
      </div>
      <div className="profile-grid">
        {n.profiles.map((p) => (
          <button className="profile-card panel" key={p.id} onClick={() => setSelected(p)}>
            <div className="profile-card-top">
              <span className="tiny-label">
                MEMBER / {String(n.profiles.indexOf(p) + 1).padStart(2, "0")}
              </span>
              <ArrowUpRight size={17} />
            </div>
            <Avatar profile={p} size="large" />
            <h2>{p.display_name || p.username}</h2>
            <p>@{p.username}</p>
            <span className="profile-status">{p.status || "INSIDE THE CIRCLE"}</span>
            <div className="profile-card-bottom">
              <span>{n.posts.filter((post) => post.author_id === p.id).length} POSTS</span>
              <span
                className={
                  p.last_seen && Date.now() - new Date(p.last_seen).getTime() < 130000
                    ? "member-online"
                    : "member-offline"
                }
              >
                {p.last_seen && Date.now() - new Date(p.last_seen).getTime() < 130000
                  ? "● ONLINE"
                  : "○ OFFLINE"}
              </span>
            </div>
          </button>
        ))}
      </div>
      {selected && (
        <div className="modal-backdrop" onClick={() => setSelected(null)}>
          <section
            className="search-modal profile-modal"
            role="dialog"
            aria-label={`${selected.username} profile`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-heading">
              <span className="section-code">THE INNER CIRCLE</span>
              <button
                className="icon-button"
                aria-label="Close profile"
                onClick={() => setSelected(null)}
              >
                <X size={18} />
              </button>
            </div>
            <Avatar profile={selected} size="large" />
            <h2>{selected.display_name || selected.username}</h2>
            <p className="profile-handle">@{selected.username}</p>
            <p className="profile-bio">{selected.bio || "Some things are better left unsaid."}</p>
            <p className="tiny-label">
              JOINED {new Date(selected.created_at).toLocaleDateString("en-GB")}
            </p>
            <Link className="primary-button compact" to="/chats">
              START A CONVERSATION
              <ArrowUpRight size={15} />
            </Link>
            <div className="profile-posts">
              {n.posts
                .filter((p) => p.author_id === selected.id)
                .map((p) => (
                  <PostCard key={p.id} post={p} />
                ))}
            </div>
          </section>
        </div>
      )}
    </>
  );
}
