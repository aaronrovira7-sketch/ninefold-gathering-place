import { useState } from "react";
import { Link } from "@tanstack/react-router";
import { Users, ArrowUpRight, X, Lock } from "lucide-react";
import { type Profile } from "@/lib/network";
import { useNetwork, Avatar, SectionTitle } from "./shell";
import { PostCard } from "./wall";
export function MiembrosPage() {
  const n = useNetwork();
  const [selected, setSelected] = useState<Profile | null>(null);
  return (
    <>
      <SectionTitle
        title="NUEVE IDENTIDADES."
        description="Sin seguidores. Sin extraños. Solo quienes lo saben."
      />
      <div className="members-banner">
        <Users size={18} />
        <span>EL CÍRCULO ESTÁ CERRADO.</span>
        <span>09 / 09 MIEMBROS</span>
        <Lock size={13} />
      </div>
      <div className="profile-grid">
        {n.profiles.map((p) => (
          <button className="profile-card panel" key={p.id} onClick={() => setSelected(p)}>
            <div className="profile-card-top">
              <span className="tiny-label">
                MIEMBRO / {String(n.profiles.indexOf(p) + 1).padStart(2, "0")}
              </span>
              <ArrowUpRight size={17} />
            </div>
            <Avatar profile={p} size="large" />
            <h2>{p.display_name || p.username}</h2>
            <p>@{p.username}</p>
            <span className="profile-status">{p.status || "DENTRO DEL CÍRCULO"}</span>
            <div className="profile-card-bottom">
              <span>{n.posts.filter((post) => post.author_id === p.id).length} PUBLICACIONES</span>
              <span
                className={
                  p.last_seen && Date.now() - new Date(p.last_seen).getTime() < 130000
                    ? "member-online"
                    : "member-offline"
                }
              >
                {p.last_seen && Date.now() - new Date(p.last_seen).getTime() < 130000
                  ? "● EN LÍNEA"
                  : "○ DESCONECTADO"}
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
            aria-label={`Perfil de ${selected.username}`}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-heading">
              <span className="section-code">EL CÍRCULO ÍNTIMO</span>
              <button
                className="icon-button"
                aria-label="Cerrar perfil"
                onClick={() => setSelected(null)}
              >
                <X size={18} />
              </button>
            </div>
            <Avatar profile={selected} size="large" />
            <h2>{selected.display_name || selected.username}</h2>
            <p className="profile-handle">@{selected.username}</p>
            <p className="profile-bio">{selected.bio || "Hay cosas que es mejor no decir."}</p>
            <p className="tiny-label">
              DESDE {new Date(selected.created_at).toLocaleDateString("es-ES")}
            </p>
            <Link className="primary-button compact" to="/chats">
              INICIAR CONVERSACIÓN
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
