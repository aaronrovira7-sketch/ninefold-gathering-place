import { networkLabel } from "@/lib/network-labels";
import { Link } from "@tanstack/react-router";
import {
  Activity,
  ArrowRight,
  ArrowUpRight,
  Flame,
  Lock,
  MessagesSquare,
  Rows3,
  Signal,
  Sparkles,
  Users,
  Zap,
  type LucideIcon,
} from "lucide-react";
import { DumpPreview } from "./dump";
import { useNetwork, Avatar, Empty } from "./shell";
import { Composer, PostCard } from "./wall";
import { VacationCountdown } from "./vacation-countdown";

type NetworkSnapshot = ReturnType<typeof useNetwork>;
type SignalPath = "/members" | "/wall" | "/chats" | "/notifications";
type SignalTone = "cyan" | "purple" | "pink" | "orange";

function SignalCard({
  to,
  icon: Icon,
  tone,
  index,
  label,
  value,
  detail,
}: {
  to: SignalPath;
  icon: LucideIcon;
  tone: SignalTone;
  index: string;
  label: string;
  value: string;
  detail: string;
}) {
  return (
    <Link to={to} className="home-signal-card" data-tone={tone}>
      <span className="home-signal-topline">
        <span>
          {index} / {label}
        </span>
        <Icon size={18} aria-hidden="true" />
      </span>
      <strong>{value}</strong>
      <span className="home-signal-detail">{detail}</span>
      <ArrowUpRight className="home-signal-arrow" size={16} aria-hidden="true" />
    </Link>
  );
}

function HomeCover({ name, online }: { name: string; online: number }) {
  return (
    <section className="home-cover" aria-labelledby="home-cover-title">
      <div className="home-cover-meta">
        <span>
          <i /> HELVETICA / RED PRIVADA
        </span>
        <span>FRECUENCIA 09 — ACTIVA</span>
      </div>
      <div className="home-cover-layout">
        <div className="home-cover-copy">
          <span className="home-cover-kicker">
            BUENAS, {name.toUpperCase()} / NODO {String(online).padStart(2, "0")}
          </span>
          <h1 id="home-cover-title">
            EL CÍRCULO
            <br />
            <span>ESTÁ EN</span>
            <br />
            MOVIMIENTO.
          </h1>
          <div className="home-cover-bottom">
            <p>Tu gente. Tus señales. Todo vuelve a pasar aquí.</p>
            <Link to="/wall" className="home-cover-action">
              SUELTA LA SEÑAL <ArrowUpRight size={18} />
            </Link>
          </div>
        </div>
        <div className="home-cover-art" aria-hidden="true">
          <span className="home-cover-art-label">HALFTONE / 2026</span>
          <span className="home-cover-number">09</span>
          <span className="home-cover-stamp">
            EL SUBSUELO
            <br />
            NADIE MÁS
          </span>
          <span className="home-cover-art-footer">CYAN / MORADO / ROSA / NARANJA</span>
        </div>
      </div>
      <div className="home-cover-baseline">
        <span>TRANSMISIÓN PRIVADA</span>
        <span>
          {online} NODOS EN LÍNEA <Signal size={15} />
        </span>
      </div>
    </section>
  );
}

function HomeSignals({
  network,
  online,
  posts,
}: {
  network: NetworkSnapshot;
  online: number;
  posts: NetworkSnapshot["posts"];
}) {
  const conversations = network.conversations.filter(
    (conversation) => conversation.kind !== "room",
  );
  const unread = network.notifications.filter((notification) => !notification.read).length;

  return (
    <section className="home-signal-grid" aria-label="Señales de la red">
      <SignalCard
        to="/members"
        icon={Users}
        tone="cyan"
        index="01"
        label="NODOS"
        value={String(network.profiles.length).padStart(2, "0")}
        detail={`${online} EN LÍNEA AHORA`}
      />
      <SignalCard
        to="/wall"
        icon={Rows3}
        tone="purple"
        index="02"
        label="EL MURO"
        value={String(posts.length).padStart(2, "0")}
        detail="PUBLICACIONES EN LA RED"
      />
      <SignalCard
        to="/chats"
        icon={MessagesSquare}
        tone="pink"
        index="03"
        label="MENSAJES"
        value={String(conversations.length).padStart(2, "0")}
        detail="CONVERSACIONES PRIVADAS"
      />
      <SignalCard
        to="/notifications"
        icon={Activity}
        tone="orange"
        index="04"
        label="ACTIVIDAD"
        value={String(unread).padStart(2, "0")}
        detail="SEÑALES SIN LEER"
      />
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
      <section className="home-transmissions" aria-labelledby="home-transmissions-title">
        <header className="home-module-heading">
          <div>
            <span>CANAL 01 / AHORA</span>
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
            <span>CANAL 02 / BAJA FRECUENCIA</span>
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
  online,
  posts,
}: {
  network: NetworkSnapshot;
  online: NetworkSnapshot["profiles"];
  posts: NetworkSnapshot["posts"];
}) {
  return (
    <aside className="home-side-stack" aria-label="En el círculo">
      <DumpPreview />
      <section className="home-members-panel panel">
        <header className="home-module-heading">
          <div>
            <span>EL GRUPO / {String(network.profiles.length).padStart(2, "0")} NODOS</span>
            <h2>En el círculo</h2>
          </div>
          <Link to="/members" aria-label="Ver los miembros">
            <ArrowUpRight size={17} />
          </Link>
        </header>
        <div className="home-members-list">
          {network.profiles.map((profile) => {
            const isOnline = online.some((member) => member.id === profile.id);
            return (
              <Link to="/members" key={profile.id}>
                <Avatar profile={profile} size="small" />
                <strong>{profile.username}</strong>
                <span className={isOnline ? "home-presence online" : "home-presence"}>
                  <i /> {isOnline ? "EN LÍNEA" : "OFFLINE"}
                </span>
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
      <div className="home-privacy-note">
        <Lock size={14} />
        <span>
          Lo que pasa aquí
          <br />
          se queda aquí.
        </span>
      </div>
    </aside>
  );
}

export function HalftoneHome() {
  const network = useNetwork();
  const me = network.profiles.find((profile) => profile.id === network.user.id);
  const online = network.profiles.filter(
    (profile) => profile.last_seen && Date.now() - new Date(profile.last_seen).getTime() < 130000,
  );
  const posts = network.posts.filter((post) => post.category !== "CONFESSIONS");

  return (
    <div className="halftone-home">
      <HomeCover name={me?.username ?? "tú"} online={online.length} />
      <VacationCountdown name={me?.username ?? "tú"} />
      <HomeSignals network={network} online={online.length} posts={posts} />
      <div className="home-board">
        <HomeFeed network={network} posts={posts} />
        <HomeSidebar network={network} online={online} posts={posts} />
      </div>
    </div>
  );
}
