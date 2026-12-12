import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import {
  Home,
  Camera,
  Sun,
  MoonStar,
  Rows3,
  MessagesSquare,
  Users,
  Bell,
  Settings,
  Search,
  ArrowUpRight,
  LogOut,
  Command,
  Menu,
  X,
  Lock,
  ArrowRight,
  Snowflake,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { networkQuery } from "@/lib/network-data";
import type { Profile } from "@/lib/network";
function isChristmasSeason(date = new Date()) {
  return date.getMonth() === 11 || (date.getMonth() === 0 && date.getDate() <= 6);
}

export const navItems = [
  { to: "/home", label: "INICIO", icon: Home },
  { to: "/wall", label: "EL MURO", icon: Rows3 },
  { to: "/chats", label: "CHATS", icon: MessagesSquare },
  { to: "/members", label: "MIEMBROS", icon: Users },
  { to: "/notifications", label: "NOTIFICACIONES", icon: Bell },
  { to: "/dump", label: "DUMP.", icon: Camera },
  { to: "/settings", label: "AJUSTES", icon: Settings },
] as const;
const mobileTabs = [
  { to: "/home", label: "Inicio" },
  { to: "/wall", label: "Muro" },
  { to: "/dump", label: "Dump" },
  { to: "/chats", label: "Chats" },
] as const;
const sheetLabels: Record<string, string> = {
  "/members": "Miembros",
  "/notifications": "Avisos",
  "/settings": "Ajustes",
};
function prettyTitle(title: string) {
  const lower = title.toLowerCase();
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}
export function useNetwork() {
  return useSuspenseQuery(networkQuery()).data;
}
export function Avatar({
  profile,
  size = "normal",
}: {
  profile?: Profile | undefined;
  size?: string;
}) {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let active = true;
    if (profile?.avatar_path)
      supabase.storage
        .from("network-media")
        .createSignedUrl(profile.avatar_path, 3600)
        .then(({ data }) => {
          if (active) setUrl(data?.signedUrl ?? "");
        });
    return () => {
      active = false;
    };
  }, [profile?.avatar_path]);
  return (
    <span className={`avatar avatar-${size}`}>
      {url ? (
        <img src={url} width={48} height={48} alt={profile?.username ?? "Miembro"} />
      ) : (
        (profile?.username.slice(0, 1).toUpperCase() ?? "?")
      )}
    </span>
  );
}
export function Shell({ children, title }: { children: ReactNode; title: string }) {
  const n = useNetwork();
  const me = n.profiles.find((p) => p.id === n.user.id);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const router = useRouter();
  const [menu, setMenu] = useState(false);
  const [search, setSearch] = useState(false);
  const [q, setQ] = useState("");
  const [clock, setClock] = useState("");
  const unread = n.notifications.filter((x) => !x.read).length;
  const preferences = me?.preferences;
  const prefRecord =
    preferences && typeof preferences === "object" && !Array.isArray(preferences)
      ? preferences
      : {};
  const navidad =
    typeof prefRecord["navidad"] === "boolean" ? prefRecord["navidad"] : isChristmasSeason();
  const isLight = prefRecord["theme"] === "light";
  async function toggleTheme() {
    await supabase
      .from("profiles")
      .update({ preferences: { ...prefRecord, theme: isLight ? "dark" : "light" } })
      .eq("id", n.user.id);
    await qc.invalidateQueries({ queryKey: ["network"] });
  }
  async function toggleNavidad() {
    await supabase
      .from("profiles")
      .update({ preferences: { ...prefRecord, navidad: !navidad } })
      .eq("id", n.user.id);
    await qc.invalidateQueries({ queryKey: ["network"] });
  }
  const showPresence = Boolean(
    preferences &&
    typeof preferences === "object" &&
    !Array.isArray(preferences) &&
    preferences["presence"] !== false,
  );
  useEffect(() => {
    const update = () =>
      setClock(
        new Date()
          .toLocaleDateString("es-ES", { day: "2-digit", month: "short", year: "numeric" })
          .toUpperCase(),
      );
    update();
    const timer = setInterval(update, 60000);
    return () => clearInterval(timer);
  }, []);
  useEffect(() => {
    let debounce: ReturnType<typeof setTimeout> | undefined;
    const refresh = () => {
      clearTimeout(debounce);
      debounce = setTimeout(() => qc.invalidateQueries({ queryKey: ["network"] }), 200);
    };
    const channel = supabase
      .channel(`network-${n.user.id}-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "posts" }, refresh)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "comments" }, refresh)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "reactions" }, refresh)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "messages" }, refresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "messages" }, refresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "posts" }, refresh)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "polls" }, refresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "polls" }, refresh)
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles" }, refresh)
      .on(
        "postgres_changes",
        { event: "INSERT", schema: "public", table: "conversations" },
        refresh,
      )
      .on(
        "postgres_changes",
        { event: "UPDATE", schema: "public", table: "conversations" },
        refresh,
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "conversation_members",
          filter: `user_id=eq.${n.user.id}`,
        },
        refresh,
      )
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "poll_votes" }, refresh)
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${n.user.id}`,
        },
        refresh,
      )
      .subscribe();
    return () => {
      clearTimeout(debounce);
      supabase.removeChannel(channel);
    };
  }, [qc, n.user.id]);
  useEffect(() => {
    if (!showPresence) return;
    const beat = () =>
      supabase.from("profiles").update({ last_seen: new Date().toISOString() }).eq("id", n.user.id);
    beat().then(() => qc.invalidateQueries({ queryKey: ["network"] }));
    const timer = setInterval(beat, 60000);
    return () => clearInterval(timer);
  }, [showPresence, n.user.id, qc]);
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearch((s) => !s);
      }
      if (e.key === "Escape") {
        setMenu(false);
        setSearch(false);
      }
    };
    window.addEventListener("keydown", fn);
    return () => window.removeEventListener("keydown", fn);
  }, []);
  async function logout() {
    await supabase.from("profiles").update({ last_seen: null }).eq("id", n.user.id);
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }
  return (
    <div
      className={`network-app halftone-theme ${preferences && typeof preferences === "object" && !Array.isArray(preferences) && preferences["theme"] === "light" ? "halftone-light" : "halftone-dark"} ${preferences && typeof preferences === "object" && !Array.isArray(preferences) && preferences["theme"] === "contrast" ? "contrast-theme" : ""} ${navidad ? "navidad-theme" : ""}`}
    >
      {navidad && <div className="navidad-snow" aria-hidden="true" />}
      <nav className="mobile-tabs" aria-label="Navegación inferior">
        {mobileTabs.map((tab) => {
          const item = navItems.find((x) => x.to === tab.to)!;
          return (
            <Link
              key={tab.to}
              to={tab.to}
              onClick={() => setMenu(false)}
              activeProps={{ className: "active", "aria-current": "page" }}
            >
              <span className="mobile-tab-icon">
                <item.icon size={22} />
              </span>
              <span>{tab.label}</span>
            </Link>
          );
        })}
        <button
          onClick={() => setMenu((m) => !m)}
          className={menu ? "active" : ""}
          aria-expanded={menu}
          aria-controls="mobile-sheet"
        >
          <span className="mobile-tab-icon">
            <Menu size={22} />
            {unread > 0 && <i className="mobile-tab-dot" />}
          </span>
          <span>Más</span>
        </button>
      </nav>
      {menu && (
        <button className="mobile-scrim" aria-label="Cerrar menú" onClick={() => setMenu(false)} />
      )}
      <section
        id="mobile-sheet"
        className={`mobile-sheet ${menu ? "mobile-sheet-open" : ""}`}
        role="dialog"
        aria-modal="true"
        aria-label="Más opciones"
        aria-hidden={!menu}
        inert={!menu}
      >
        <span className="mobile-sheet-handle" aria-hidden="true" />
        <Link to="/settings" className="mobile-sheet-profile" onClick={() => setMenu(false)}>
          <Avatar profile={me} />
          <span>
            <b>@{me?.username}</b>
            <small>Ver perfil y ajustes</small>
          </span>
          <ArrowRight size={18} />
        </Link>
        <div className="mobile-sheet-grid">
          {navItems
            .filter((x) => !mobileTabs.some((t) => t.to === x.to))
            .map((item) => (
              <Link
                key={item.to}
                to={item.to}
                onClick={() => setMenu(false)}
                activeProps={{ className: "active" }}
              >
                <span className="mobile-sheet-icon">
                  <item.icon size={20} />
                  {item.to === "/notifications" && unread > 0 && <b>{unread}</b>}
                </span>
                <span>{sheetLabels[item.to] ?? item.label}</span>
              </Link>
            ))}
          <button
            onClick={() => {
              setMenu(false);
              setSearch(true);
            }}
          >
            <span className="mobile-sheet-icon">
              <Search size={20} />
            </span>
            <span>Buscar</span>
          </button>
        </div>
        <div className="mobile-sheet-toggles">
          <button onClick={toggleTheme} aria-pressed={!isLight}>
            {isLight ? <MoonStar size={18} /> : <Sun size={18} />}
            <span>{isLight ? "Modo oscuro" : "Modo claro"}</span>
          </button>
          <button onClick={toggleNavidad} aria-pressed={navidad}>
            <Snowflake size={18} />
            <span>{navidad ? "Quitar Navidad" : "Modo Navidad"}</span>
          </button>
        </div>
        <button className="mobile-sheet-logout" onClick={logout}>
          <LogOut size={17} /> Cerrar sesión
        </button>
      </section>
      <aside className={`sidebar ${menu ? "sidebar-open" : ""}`}>
        <Link to="/home" className="wordmark sidebar-logo">
          HELVETICA<span>®</span>
        </Link>
        <div className="sidebar-sub">EL SUBSUELO</div>
        <button
          className="mobile-close icon-button"
          aria-label="Cerrar navegación"
          onClick={() => setMenu(false)}
        >
          <X size={20} />
        </button>
        <div className="sidebar-network">
          <span className="status-dot" />
          <span>RED PRIVADA</span>
          <Lock size={12} />
        </div>
        <nav>
          {navItems.map((item, i) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMenu(false)}
              className="nav-link"
              aria-label={item.label}
              title={item.label}
              activeProps={{ className: "nav-link active" }}
            >
              <span className="nav-number">0{i + 1}</span>
              <item.icon size={17} />
              <span>{item.label}</span>
              {item.to === "/notifications" && unread > 0 && <b className="nav-count">{unread}</b>}
            </Link>
          ))}
        </nav>
        <div className="sidebar-manifesto">
          TU CÍRCULO.
          <br />
          TUS SECRETOS.
          <span>
            LO QUE PASA AQUÍ,
            <br />
            SE QUEDA AQUÍ.
          </span>
          <ArrowUpRight size={25} />
        </div>
        <div className="sidebar-bottom">
          <Avatar profile={me} />
          <div>
            <b>{me?.username}</b>
            <span>
              <i className="status-dot" /> EN LÍNEA
            </span>
          </div>
          <button className="icon-button" aria-label="Cerrar sesión" onClick={logout}>
            <LogOut size={17} />
          </button>
        </div>
      </aside>
      <div className="main-container">
        <header className="mobile-appbar">
          <h1>{prettyTitle(title)}</h1>
          <div className="mobile-appbar-actions">
            <button aria-label="Buscar en la red" onClick={() => setSearch(true)}>
              <Search size={20} />
            </button>
            <Link
              to="/notifications"
              aria-label={`Notificaciones${unread ? `, ${unread} sin leer` : ""}`}
            >
              <Bell size={20} />
              {unread > 0 && <b>{unread > 9 ? "9+" : unread}</b>}
            </Link>
            <Link to="/settings" aria-label="Tu perfil">
              <Avatar profile={me} size="small" />
            </Link>
          </div>
        </header>
        <header className="topbar">
          <div className="breadcrumb">
            <button
              aria-label="Abrir navegación"
              className="icon-button mobile-menu"
              onClick={() => setMenu(true)}
            >
              <Menu size={19} />
            </button>
            <span>LA RED</span>
            <span>/</span>
            <b>{title}</b>
          </div>
          <div className="topbar-right">
            <button
              className="icon-button navidad-toggle"
              aria-label={navidad ? "Quitar modo navideño" : "Activar modo navideño"}
              aria-pressed={navidad}
              title={navidad ? "Quitar modo navideño" : "Modo navideño"}
              onClick={toggleNavidad}
            >
              <Snowflake size={18} />
            </button>
            <button
              className="icon-button"
              aria-label="Cambiar modo claro y oscuro"
              onClick={async () => {
                const existing =
                  preferences && typeof preferences === "object" && !Array.isArray(preferences)
                    ? preferences
                    : {};
                await supabase
                  .from("profiles")
                  .update({
                    preferences: {
                      ...existing,
                      theme: existing["theme"] === "light" ? "dark" : "light",
                    },
                  })
                  .eq("id", n.user.id);
                await qc.invalidateQueries({ queryKey: ["network"] });
              }}
            >
              {preferences &&
              typeof preferences === "object" &&
              !Array.isArray(preferences) &&
              preferences["theme"] === "light" ? (
                <MoonStar size={19} />
              ) : (
                <Sun size={19} />
              )}
            </button>
            <span className="date-display">{clock}</span>
            <button
              className="search-trigger"
              aria-label="Buscar en la red"
              onClick={() => setSearch(true)}
            >
              <Search size={16} />
              <span>Buscar en la red</span>
              <kbd>⌘ K</kbd>
            </button>
            <Link to="/notifications" className="icon-button bell-link" aria-label="Notificaciones">
              <Bell size={18} />
              {unread > 0 && <i />}
            </Link>
            <Link to="/settings">
              <Avatar profile={me} size="small" />
            </Link>
          </div>
        </header>
        <main className="main-content">{children}</main>
        <footer className="main-footer">
          <span>HELVETICA © 2026</span>
          <span className="footer-secure">
            <Lock size={10} /> SESIÓN CIFRADA
          </span>
        </footer>
      </div>
      {search && (
        <div className="modal-backdrop" onClick={() => setSearch(false)}>
          <section
            className="search-modal"
            role="dialog"
            aria-label="Buscar en la red"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-heading">
              <h2>ENCUÉNTRALO. GUARDA EL SECRETO.</h2>
              <button
                className="icon-button"
                aria-label="Cerrar búsqueda"
                onClick={() => setSearch(false)}
              >
                <X size={20} />
              </button>
            </div>
            <input
              autoFocus
              aria-label="Búsqueda global"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Busca miembros, publicaciones, conversaciones…"
            />
            {q && (
              <div className="search-results">
                {n.profiles
                  .filter((p) => p.username.includes(q.toLowerCase()))
                  .map((p) => (
                    <Link to="/members" key={p.id} onClick={() => setSearch(false)}>
                      <Avatar profile={p} />@{p.username}
                      <ArrowRight size={16} />
                    </Link>
                  ))}
                {n.posts
                  .filter(
                    (p) =>
                      p.category !== "CONFESSIONS" &&
                      p.body.toLowerCase().includes(q.toLowerCase()),
                  )
                  .map((p) => (
                    <Link to="/wall" key={p.id} onClick={() => setSearch(false)}>
                      {p.body.slice(0, 100)}
                      <ArrowRight size={16} />
                    </Link>
                  ))}
                {n.conversations
                  .filter(
                    (c) => c.kind !== "room" && c.name.toLowerCase().includes(q.toLowerCase()),
                  )
                  .map((c) => (
                    <Link to="/chats" key={c.id} onClick={() => setSearch(false)}>
                      {c.name}
                      <ArrowRight size={16} />
                    </Link>
                  ))}
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
export function SectionTitle({
  title,
  description,
  children,
}: {
  title: string;
  description: string;
  children?: ReactNode;
}) {
  return (
    <div className="section-title">
      <div>
        <h1>{title}</h1>
        <p>{description}</p>
      </div>
      {children}
    </div>
  );
}
export function Empty({
  icon: Icon = MessagesSquare,
  title,
  detail,
}: {
  icon?: typeof MessagesSquare;
  title: string;
  detail: string;
}) {
  return (
    <div className="empty-state">
      <Icon size={28} />
      <h3>{title}</h3>
      <p>{detail}</p>
    </div>
  );
}
export function PageError({ error }: { error: unknown }) {
  return (
    <div className="page-error">
      <h2>LA RED NECESITA UN MOMENTO.</h2>
      <p>{error instanceof Error ? error.message : "No se pudo cargar esta página."}</p>
      <button className="primary-button" onClick={() => window.location.reload()}>
        REINTENTAR <ArrowRight size={16} />
      </button>
    </div>
  );
}
