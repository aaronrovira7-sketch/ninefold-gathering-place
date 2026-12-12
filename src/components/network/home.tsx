import { DumpPreview } from "./dump";
import { networkLabel } from "@/lib/network-labels";
import { Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  ArrowRight,
  Flame,
  MessagesSquare,
  Activity,
  Users,
  Rows3,
  Lock,
  Moon,
  Plus,
} from "lucide-react";
import { useNetwork, Avatar, Empty } from "./shell";
import { Composer, PostCard } from "./wall";
export function HomePage() {
  const n = useNetwork();
  const me = n.profiles.find((p) => p.id === n.user.id);
  const online = n.profiles.filter(
    (p) => p.last_seen && Date.now() - new Date(p.last_seen).getTime() < 130000,
  );
  const posts = n.posts.filter((p) => p.category !== "CONFESSIONS");
  return (
    <>
      <div className="home-welcome">
        <div>
          <span className="eyebrow">DE VUELTA EN CASA, {me?.username.toUpperCase()}.</span>
          <h1>
            YA ESTÁS DENTRO.
            <br />
            <span>QUE SIGA ASÍ.</span>
          </h1>
          <p>Tu gente. Tus historias. Nada sale de este círculo.</p>
        </div>
        <div className="welcome-stamp">
          <span className="stamp-small">EL SUBSUELO</span>
          <span className="stamp-nine">09</span>
          <span className="stamp-small">EL ACCESO ES UN PRIVILEGIO</span>
          <div className="stamp-corner" />
        </div>
      </div>
      <DumpPreview />
      <section className="stats-grid">
        <Link to="/members" className="stat">
          <span>
            DENTRO DEL CÍRCULO <Users size={15} />
          </span>
          <div>
            09<small>/ 09 MIEMBROS</small>
          </div>
          <p>
            <i className="status-dot" />
            {online.length} en línea ahora
          </p>
        </Link>
        <Link to="/wall" className="stat">
          <span>
            PALABRAS EN EL MURO <Rows3 size={15} />
          </span>
          <div>
            {String(posts.length).padStart(2, "0")}
            <small>PUBLICACIONES</small>
          </div>
          <p>
            Nada pasa desapercibido <ArrowUpRight size={12} />
          </p>
        </Link>
        <Link to="/chats" className="stat">
          <span>
            CONVERSACIONES PRIVADAS <MessagesSquare size={15} />
          </span>
          <div>
            {String(n.conversations.filter((c) => c.kind !== "room").length).padStart(2, "0")}
            <small>CONVERSACIONES</small>
          </div>
          <p>
            Entre tú y los tuyos <ArrowUpRight size={12} />
          </p>
        </Link>
        <Link to="/notifications" className="stat">
          <span>
            ACTIVIDAD DE LA RED <Activity size={15} />
          </span>
          <div>
            {String(n.notifications.filter((x) => !x.read).length).padStart(2, "0")}
            <small>SIN LEER</small>
          </div>
          <p>
            El círculo nunca duerme <ArrowUpRight size={12} />
          </p>
        </Link>
      </section>
      <div className="home-grid">
        <div className="home-feed">
          <div className="block-heading">
            <h2>
              LOS ÚLTIMOS SUSURROS
              <span className="tiny-square" />
            </h2>
            <Link to="/wall">
              EL MURO <ArrowUpRight size={15} />
            </Link>
          </div>
          <Composer />
          {posts.slice(0, 3).map((p) => (
            <PostCard key={p.id} post={p} />
          ))}
          {!posts.length && (
            <div className="first-whisper panel">
              <span className="section-code">[ EL COMIENZO DE ALGO ]</span>
              <h3>
                CADA SECRETO
                <br />
                EMPIEZA CON
                <br />
                <span>UN SUSURRO.</span>
              </h3>
              <p>El muro está en silencio. Da el primer paso.</p>
              <ArrowUpRight className="whisper-arrow" size={62} />
            </div>
          )}
          <Link className="full-wall-link" to="/wall">
            NADA QUE OCULTAR. TODO POR COMPARTIR. <ArrowRight size={17} />
          </Link>
          <div className="block-heading recent-heading">
            <h2>ENTRE NOSOTROS.</h2>
            <Link to="/chats">
              CHATS <ArrowUpRight size={15} />
            </Link>
          </div>
          {n.conversations
            .filter((c) => c.kind !== "room")
            .slice(0, 3)
            .map((c) => (
              <Link to="/chats" key={c.id} className="recent-conversation panel">
                <MessagesSquare size={20} />
                <div>
                  <b>{c.name}</b>
                  <span>CONVERSACIÓN PRIVADA</span>
                </div>
                <ArrowUpRight size={18} />
              </Link>
            ))}
          {!n.conversations.filter((c) => c.kind !== "room").length && (
            <div className="quiet-message panel">
              <MessagesSquare size={22} />
              <p>Algunas conversaciones merecen un espacio privado.</p>
              <Link to="/chats">
                INICIA UNA <ArrowUpRight size={14} />
              </Link>
            </div>
          )}
        </div>
        <aside className="home-right">
          <section className="panel members-widget">
            <div className="panel-heading">
              EL CÍRCULO ÍNTIMO <span>09</span>
            </div>
            <p className="widget-subtitle">Nadie más lo entiende. Ellos sí.</p>
            <div className="members-list">
              {n.profiles.map((p) => (
                <Link to="/members" key={p.id}>
                  <Avatar profile={p} size="small" />
                  <b>{p.username}</b>
                  <span
                    className={
                      online.some((o) => o.id === p.id) ? "member-online" : "member-offline"
                    }
                  >
                    <i />
                    {online.some((o) => o.id === p.id) ? "EN LÍNEA" : "DESCONECTADO"}
                  </span>
                </Link>
              ))}
            </div>
            <Link className="widget-link" to="/members">
              LAS NUEVE IDENTIDADES <ArrowUpRight size={14} />
            </Link>
          </section>
          <Link to="/after-hours" className="after-hours-promo">
            <div>
              <Moon size={16} />
              <span>CUANDO SE APAGAN LAS LUCES</span>
              <ArrowUpRight size={17} />
            </div>
            <h3>
              TRAS
              <br />
              NOCHANDO<span>↗</span>
            </h3>
            <p>Buena compañía. Horas poco razonables.</p>
            <span className="room-chip">
              {n.conversations.filter((c) => c.kind === "room").length} SALAS / SOLO MIEMBROS
            </span>
          </Link>
          <section className="panel trending-widget">
            <div className="panel-heading">
              <span>
                <Flame size={14} /> BAJO EL RADAR
              </span>
              <span>↗</span>
            </div>
            {posts.length ? (
              ["TEA", "BREAKING", "GENERAL"].map((c) => (
                <Link to="/wall" search={{ category: c }} key={c}>
                  <span>#{networkLabel(c).toLowerCase()}</span>
                  <span>{posts.filter((p) => p.category === c).length} publicaciones</span>
                </Link>
              ))
            ) : (
              <p>El próximo tema de conversación empieza contigo.</p>
            )}
          </section>
          <div className="network-disclaimer">
            <Lock size={13} />
            <p>
              Lo que pasa en HELVETICA
              <br />
              se queda en HELVETICA.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}
