import { Link } from "@tanstack/react-router";
import { BookOpen, Camera, Flame, ArrowRight, MessagesSquare, Users, Zap } from "lucide-react";
import { DumpPreview, DumpStreakBanner } from "./dump";
import { ApuntesPreview } from "./apuntes";
import { useNetwork, Avatar, Banner, Empty, openMemberProfile } from "./shell";
import { Composer, PostCard } from "./wall";
import { MobileHome } from "./mobile-home";
import { VacationCountdown } from "./vacation-countdown";
import { SongNotes } from "./song-notes";
import { UpcomingCard } from "./upcoming-card";
import { CircleMission } from "./circle-mission";
import { VinylWidget } from "./vinyl-widget";

type NetworkSnapshot = ReturnType<typeof useNetwork>;

const mobileQuickActions = [
  { to: "/wall", label: "Nueva señal", icon: Zap, tone: "orange" },
  { to: "/dump", label: "Subir DUMP.", icon: Camera, tone: "pink" },
  { to: "/apuntes", label: "Apuntes", icon: BookOpen, tone: "cyan" },
  { to: "/chats", label: "DM", icon: MessagesSquare, tone: "purple" },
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

function Stories({ network }: { network: NetworkSnapshot }) {
  return (
    <ul className="social-stories panel" aria-label="El círculo">
      {network.profiles.map((profile) => {
        const online =
          Boolean(profile.last_seen) &&
          Date.now() - new Date(profile.last_seen as string).getTime() < 130000;
        return (
          <li key={profile.id}>
            <button type="button" onClick={() => openMemberProfile(profile.id)}>
              <span className="social-ring" data-online={online || undefined}>
                <Avatar profile={profile} />
              </span>
              <span>{profile.id === network.user.id ? "Tú" : profile.username}</span>
            </button>
          </li>
        );
      })}
    </ul>
  );
}

export function HalftoneHome() {
  const network = useNetwork();
  const me = network.profiles.find((profile) => profile.id === network.user.id);
  const posts = network.posts.filter((post) => post.category !== "CONFESSIONS");

  return (
    <>
      <MobileHome />
      <div className="halftone-home social-home desktop-home">
        <aside className="social-profile panel" aria-label="Tu perfil">
          <Banner profile={me} className="social-profile-cover" />
          <Avatar profile={me} size="large" />
          <h2>{me?.display_name || me?.username}</h2>
          <p>@{me?.username}</p>
          {me?.status && <p className="social-profile-status">{me.status}</p>}
          <dl>
            <div>
              <dt>Publicaciones</dt>
              <dd>{posts.filter((post) => post.author_id === network.user.id).length}</dd>
            </div>
            <div>
              <dt>Racha DUMP.</dt>
              <dd>{network.streaks[network.user.id] ?? 0}</dd>
            </div>
          </dl>
          <Link to="/settings">Editar perfil</Link>
          <UpcomingCard />
        </aside>
        <div className="social-feed">
          <div className="neo-streak-capsule" aria-label="Tu racha">
            <Flame size={18} />
            <b>{network.streaks[network.user.id] ?? 0}</b>
            <span>días de racha</span>
            <Link to="/dump" className="neo-btn neo-btn-pink">
              <Camera size={16} /> Photo Dump
            </Link>
          </div>
          <Stories network={network} />
          <DumpStreakBanner />
          <MobileQuickStrip />
          <Composer />
          <SongNotes />
          {posts.slice(0, 10).map((post) => (
            <PostCard key={post.id} post={post} />
          ))}
          {!posts.length && (
            <Empty icon={Zap} title="Todavía no hay publicaciones" detail="Sube la primera." />
          )}
          {posts.length > 0 && (
            <Link className="home-all-posts" to="/wall">
              Ver todo el muro <ArrowRight size={16} />
            </Link>
          )}
        </div>
        <aside className="social-rail" aria-label="En el círculo">
          <VinylWidget />
          <VacationCountdown name={me?.username ?? "tú"} />
          <CircleMission />
          <DumpPreview />
          <ApuntesPreview />
        </aside>
      </div>
    </>
  );
}
