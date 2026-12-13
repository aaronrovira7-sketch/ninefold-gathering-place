import { networkLabel } from "@/lib/network-labels";
import { Link } from "@tanstack/react-router";
import {
  ArrowUpRight,
  BookOpen,
  Camera,
  Flame,
  ArrowRight,
  MessagesSquare,
  Sparkles,
  Users,
  Zap,
} from "lucide-react";
import { DumpPreview } from "./dump";
import { ApuntesPreview } from "./apuntes";
import { useNetwork, Avatar, Empty } from "./shell";
import { Composer, PostCard } from "./wall";
import { VacationCountdown } from "./vacation-countdown";
import { SongNotes } from "./song-notes";

type NetworkSnapshot = ReturnType<typeof useNetwork>;

function HomeCover({ name }: { name: string }) {
  return (
    <section className="home-cover" aria-labelledby="home-cover-title">
      <div className="home-cover-meta">
        <span>
          <i /> HELVETICA / RED PRIVADA
        </span>
      </div>
      <div className="home-cover-layout">
        <div className="home-cover-copy">
          <span className="home-cover-kicker">HOLA, {name.toUpperCase()}</span>
          <h1 id="home-cover-title">
            EL CÍRCULO
            <br />
            <span>ESTÁ EN</span>
            <br />
            MOVIMIENTO.
          </h1>
          <div className="home-cover-bottom">
            <p>Un espacio tuyo. Lo que importa empieza aquí.</p>
            <Link to="/wall" className="home-cover-action">
              SUELTA LA SEÑAL <ArrowUpRight size={18} />
            </Link>
          </div>
        </div>
        <div className="home-cover-art" aria-hidden="true">
          <span className="home-cover-art-label">HELVETICA</span>
          <span className="home-cover-number">H</span>
          <span className="home-cover-stamp">TU CÍRCULO</span>
          <span className="home-cover-art-footer">RED PRIVADA</span>
        </div>
      </div>
    </section>
  );
}

function HomeFeed({
  network,
  posts,
}: {
  network: NetworkSnapshot;
  posts: NetworkSnapshot["posts"];
}) {
  const conversations = network.conversations.filter(
    (conversation) => conversation.kind !== "room",
  );

  return (
    <div className="home-main-stack">
      <SongNotes />
      <section className="home-transmissions" aria-labelledby="home-transmissions-title">
        <header className="home-module-heading">
          <div>
            <h2 id="home-transmissions-title">Últimas transmisiones</h2>
          </div>
          <Link to="/wall" aria-label="Ver todas las publicaciones del muro">
            VER TODO <ArrowUpRight size={16} />
          </Link>
        </header>
        <Composer />
        {posts.slice(0, 3).map((post) => (
          <PostCard key={post.id} post={post} />
        ))}
        {!posts.length && (
          <Empty
            icon={Zap}
            title="EL CANAL ESTÁ ABIERTO."
            detail="Todavía no hay señales. Lanza la primera al muro."
          />
        )}
        {posts.length > 0 && (
          <Link className="home-all-posts" to="/wall">
            ABRIR EL MURO COMPLETO <ArrowRight size={16} />
          </Link>
        )}
      </section>
      <section className="home-private-messages" aria-labelledby="home-private-title">
        <header className="home-module-heading">
          <div>
            <h2 id="home-private-title">Entre nosotros</h2>
          </div>
          <Link to="/chats" aria-label="Ver todas las conversaciones">
            CHATS <ArrowUpRight size={16} />
          </Link>
        </header>
        {conversations.slice(0, 3).map((conversation) => (
          <Link to="/chats" key={conversation.id} className="home-message-link">
            <MessagesSquare size={20} />
            <span>
              <strong>{conversation.name}</strong>
              <small>CONVERSACIÓN PRIVADA</small>
            </span>
            <ArrowUpRight size={17} />
          </Link>
        ))}
        {!conversations.length && (
          <div className="home-message-empty">
            <p>Algunas señales son solo para los tuyos.</p>
            <Link to="/chats">
              INICIA UNA CONVERSACIÓN <ArrowUpRight size={15} />
            </Link>
          </div>
        )}
      </section>
    </div>
  );
}

function HomeSidebar({
  network,
  posts,
}: {
  network: NetworkSnapshot;
  posts: NetworkSnapshot["posts"];
}) {
  return (
    <aside className="home-side-stack" aria-label="En el círculo">
      <DumpPreview />
      <ApuntesPreview />
      <section className="home-members-panel panel">
        <header className="home-module-heading">
          <div>
            <h2>En el círculo</h2>
          </div>
          <Link to="/members" aria-label="Ver los miembros">
            <ArrowUpRight size={17} />
          </Link>
        </header>
        <div className="home-members-list">
          {network.profiles.map((profile) => {
            return (
              <Link to="/members" key={profile.id}>
                <Avatar profile={profile} size="small" />
                <strong>{profile.username}</strong>
              </Link>
            );
          })}
        </div>
      </section>
      <section className="home-topics-panel panel">
        <header className="home-module-heading">
          <div>
            <span>LO QUE RESUENA</span>
            <h2>
              <Flame size={17} /> Bajo el radar
            </h2>
          </div>
          <span className="home-topic-star">
            <Sparkles size={18} aria-hidden="true" />
          </span>
        </header>
        {posts.length ? (
          ["TEA", "BREAKING", "GENERAL"].map((category) => (
            <Link to="/wall" search={{ category }} key={category}>
              <span>#{networkLabel(category).toLowerCase()}</span>
              <span>{posts.filter((post) => post.category === category).length}</span>
            </Link>
          ))
        ) : (
          <p>La próxima conversación empieza contigo.</p>
        )}
      </section>
    </aside>
  );
}

const mobileQuickActions = [
  { to: "/wall", label: "Nueva señal", icon: Zap, tone: "orange" },
  { to: "/dump", label: "Subir DUMP.", icon: Camera, tone: "pink" },
  { to: "/apuntes", label: "Apuntes", icon: BookOpen, tone: "cyan" },
  { to: "/chats", label: "Chats", icon: MessagesSquare, tone: "purple" },
  { to: "/members", label: "El círculo", icon: Users, tone: "orange" },
] as const;

function MobileQuickStrip() {
  return (
    <nav className="mobile-quick-strip" aria-label="Accesos rápidos">
      {mobileQuickActions.map((action) => (
        <Link key={action.to} to={action.to} className={`mobile-quick-pill tone-${action.tone}`}>
          <span className="mobile-quick-icon">
            <action.icon size={16} />
          </span>
          <span>{action.label}</span>
        </Link>
      ))}
    </nav>
  );
}

export function HalftoneHome() {
  const network = useNetwork();
  const me = network.profiles.find((profile) => profile.id === network.user.id);
  const posts = network.posts.filter((post) => post.category !== "CONFESSIONS");

  return (
    <div className="halftone-home">
      <HomeCover name={me?.username ?? "tú"} />
      <MobileQuickStrip />
      <VacationCountdown name={me?.username ?? "tú"} />
      <div className="home-board">
        <HomeFeed network={network} posts={posts} />
        <HomeSidebar network={network} posts={posts} />
      </div>
    </div>
  );
}
