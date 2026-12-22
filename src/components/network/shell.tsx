import { useEffect, useRef, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouter, useRouterState } from "@tanstack/react-router";
import { useSuspenseQuery, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  PawPrint,
  Home,
  Camera,
  Sun,
  MoonStar,
  Rows3,
  MessagesSquare,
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
  TreePine,
  MoreHorizontal,
  BookOpen,
  Flame,
  ClipboardList,
  DoorClosed,
} from "lucide-react";
import { streakTier } from "@/lib/streak";
import { storeIsOpen } from "@/lib/tienda";
import { PLAYLIST_URL } from "@/lib/playlist";
import { useMobileGestures } from "@/lib/motion";
import { InAppToasts } from "./in-app-toasts";
import { IconPopup } from "./icon-popup";
import { UpdatePopup } from "./update-popup";
import { WrappedGate } from "./wrapped";
import { supabase } from "@/integrations/supabase/client";
import { networkQuery, type NetworkData } from "@/lib/network-data";
import {
  formatPushBody,
  notificationDestination,
  showPwaNotification,
} from "@/lib/pwa-notifications";
import type { Profile } from "@/lib/network";
function isChristmasSeason(date = new Date()) {
  return date.getMonth() === 11 || (date.getMonth() === 0 && date.getDate() <= 6);
}

export const navItems = [
  { to: "/home", label: "INICIO", icon: Home },
  { to: "/wall", label: "EL MURO", icon: Rows3 },
  { to: "/chats", label: "DM", icon: MessagesSquare },
  { to: "/notifications", label: "NOTIFICACIONES", icon: Bell },
  { to: "/dump", label: "DUMP.", icon: Camera },
  { to: "/apuntes", label: "APUNTES", icon: BookOpen },
  { to: "/ausencias", label: "AUSENCIAS", icon: ClipboardList },
  { to: "/tienda", label: "TIENDA", icon: DoorClosed },
  { to: "/mascota", label: "MASCOTA", icon: PawPrint },
  { to: "/settings", label: "AJUSTES", icon: Settings },
] as const;
/** Interruptor DUMP · CHATS: las dos pantallas funcionan como una sola sección. */
export function DumpChatsSwitch() {
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  return (
    <div className="dump-chats-switch" role="tablist" aria-label="DUMP y chats">
      <Link
        to="/dump"
        role="tab"
        aria-selected={pathname !== "/chats"}
        className={pathname !== "/chats" ? "active" : ""}
      >
        <Camera size={15} /> DUMP.
      </Link>
      <Link
        to="/chats"
        role="tab"
        aria-selected={pathname === "/chats"}
        className={pathname === "/chats" ? "active" : ""}
      >
        <MessagesSquare size={15} /> CHATS
      </Link>
    </div>
  );
}
export function useNetwork() {
  return useSuspenseQuery(networkQuery()).data;
}

export function openMemberProfile(userId: string) {
  if (typeof window !== "undefined") {
    window.dispatchEvent(new CustomEvent("helvetica:open-profile", { detail: userId }));
  }
}

export function StreakBadge({ userId }: { userId?: string | null | undefined }) {
  const n = useNetwork();
  if (!userId) return null;
  const streak = n.streaks[userId] ?? 0;
  if (streak <= 0) return null;
  return (
    <span
      className="streak-badge"
      data-tier={streakTier(streak)}
      title={`${streak} días de racha en DUMP.`}
    >
      <Flame size={11} fill="currentColor" />
      {streak}
    </span>
  );
}
export function Banner({
  profile,
  className,
}: {
  profile?: Profile | undefined;
  className?: string;
}) {
  const path = profile?.banner_path ?? null;
  const { data: url = "" } = useQuery({
    queryKey: ["signed-avatar", path],
    enabled: Boolean(path),
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from("network-media")
        .createSignedUrl(path!, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
    staleTime: 50 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
  return (
    <div className={`profile-banner ${className ?? ""}`} aria-hidden="true">
      {url && <img src={url} alt="" decoding="async" loading="lazy" />}
    </div>
  );
}
export function Avatar({
  profile,
  size = "normal",
}: {
  profile?: Profile | undefined;
  size?: string;
}) {
  const { data: url = "" } = useQuery({
    queryKey: ["signed-avatar", profile?.avatar_path],
    enabled: Boolean(profile?.avatar_path),
    queryFn: async () => {
      const { data, error } = await supabase.storage
        .from("network-media")
        .createSignedUrl(profile!.avatar_path!, 3600);
      if (error) throw error;
      return data.signedUrl;
    },
    staleTime: 50 * 60 * 1000,
    gcTime: 60 * 60 * 1000,
    refetchOnWindowFocus: false,
  });
  return (
    <span className={`avatar avatar-${size}`}>
      {url ? (
        <img
          src={url}
          width={48}
          height={48}
          decoding="async"
          alt={profile?.username ?? "Miembro"}
        />
      ) : (
        (profile?.username.slice(0, 1).toUpperCase() ?? "?")
      )}
    </span>
  );
}
const SNOWFLAKES = Array.from({ length: 14 }, (_, i) => ({
  id: i,
  x: `${((i * 41) % 96) + 2}%`,
  size: `${3 + (i % 4) * 1.3}px`,
  dur: `${8 + (i % 6) * 1.8}s`,
  delay: `${-((i * 1.4) % 9)}s`,
  drift: `${(i % 2 === 0 ? 1 : -1) * (14 + (i % 3) * 10)}px`,
  opacity: 0.42 + (i % 4) * 0.14,
}));

export function Shell({ children, title }: { children: ReactNode; title: string }) {
  const n = useNetwork();
  const me = n.profiles.find((p) => p.id === n.user.id);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [menu, setMenu] = useState(false);
  const dockRef = useRef<HTMLElement>(null);
  const { pull, refreshing } = useMobileGestures();
  const router = useRouter();
  // Cuando el móvil está libre, precarga las pantallas principales para que el cambio de pestaña sea instantáneo
  useEffect(() => {
    const run = () => {
      for (const to of ["/home", "/wall", "/dump", "/chats", "/tienda"] as const)
        void router.preloadRoute({ to }).catch(() => undefined);
    };
    const w = window as Window & { requestIdleCallback?: (cb: () => void) => number };
    if (w.requestIdleCallback) w.requestIdleCallback(run);
    else setTimeout(run, 1500);
  }, [router]);
  const [search, setSearch] = useState(false);
  const [profileModalId, setProfileModalId] = useState<string | null>(null);
  const [q, setQ] = useState("");
  const [clock, setClock] = useState("");
  const unread = n.notifications.filter((x) => !x.read).length;
  const pathname = useRouterState({ select: (state) => state.location.pathname });
  useEffect(() => {
    const dock = dockRef.current;
    const el = dock?.querySelector<HTMLElement>("a.active");
    if (!dock || !el) return;
    dock.scrollTo({
      left: el.offsetLeft - (dock.clientWidth - el.clientWidth) / 2,
      behavior: "auto",
    });
  }, [pathname]);
  const preferences = me?.preferences;
  const prefRecord =
    preferences && typeof preferences === "object" && !Array.isArray(preferences)
      ? preferences
      : {};
  const navidad =
    typeof prefRecord["navidad"] === "boolean" ? prefRecord["navidad"] : isChristmasSeason();
  async function toggleNavidad() {
    const nextNavidad = !navidad;
    qc.setQueryData(["network"], (prev: typeof n | undefined) => {
      if (!prev) return prev;
      return {
        ...prev,
        profiles: prev.profiles.map((p) =>
          p.id === n.user.id ? { ...p, preferences: { ...prefRecord, navidad: nextNavidad } } : p,
        ),
      };
    });
    await supabase
      .from("profiles")
      .update({ preferences: { ...prefRecord, navidad: nextNavidad } })
      .eq("id", n.user.id);
  }
  const showPresence = Boolean(
    preferences &&
    typeof preferences === "object" &&
    !Array.isArray(preferences) &&
    preferences["presence"] !== false,
  );
  const themeMode = (prefRecord["theme"] === "light" ? 0 : 1) + (navidad ? 2 : 0);
  const THEME_MODES = [
    { name: "Claro", theme: "light", navidad: false, Icon: Sun },
    { name: "Oscuro", theme: "dark", navidad: false, Icon: MoonStar },
    { name: "Navideño claro", theme: "light", navidad: true, Icon: TreePine },
    { name: "Navideño oscuro", theme: "dark", navidad: true, Icon: Snowflake },
  ] as const;
  async function cycleTheme() {
    const next = THEME_MODES[(themeMode + 1) % THEME_MODES.length]!;
    const nextPrefs = { ...prefRecord, theme: next.theme, navidad: next.navidad };
    qc.setQueryData(["network"], (prev: typeof n | undefined) =>
      prev
        ? {
            ...prev,
            profiles: prev.profiles.map((p) =>
              p.id === n.user.id ? { ...p, preferences: nextPrefs } : p,
            ),
          }
        : prev,
    );
    await supabase.from("profiles").update({ preferences: nextPrefs }).eq("id", n.user.id);
  }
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
    type NetworkRow = Record<string, unknown> & { id: string };
    const mergeList = <T extends { id: string }>(list: T[], row: T, limit: number) =>
      [row, ...list.filter((item) => item.id !== row.id)].slice(0, limit);
    const applyToNetwork = (table: keyof NetworkData, row: NetworkRow) =>
      qc.setQueryData(["network"], (previous: NetworkData | undefined) => {
        if (!previous) return previous;
        const list = previous[table] as unknown;
        if (!Array.isArray(list)) return previous;
        return {
          ...previous,
          [table]: mergeList(list as Array<{ id: string }>, row as unknown as { id: string }, 500),
        };
      });
    const channel = supabase
      .channel(`network-${n.user.id}-${crypto.randomUUID()}`)
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "posts" }, (p) =>
        applyToNetwork("posts", p.new as NetworkRow),
      )
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "comments" }, (p) =>
        applyToNetwork("comments", p.new as NetworkRow),
      )
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "reactions" }, (p) =>
        applyToNetwork("reactions", p.new as NetworkRow),
      )
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "polls" }, (p) =>
        applyToNetwork("polls", p.new as NetworkRow),
      )
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "conversations" }, (p) =>
        applyToNetwork("conversations", p.new as NetworkRow),
      )
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "profiles" }, (p) =>
        applyToNetwork("profiles", p.new as NetworkRow),
      )
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "posts" }, (p) =>
        applyToNetwork("posts", p.new as NetworkRow),
      )
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "polls" }, (p) =>
        applyToNetwork("polls", p.new as NetworkRow),
      )
      .on("postgres_changes", { event: "UPDATE", schema: "public", table: "conversations" }, (p) =>
        applyToNetwork("conversations", p.new as NetworkRow),
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "conversation_members",
          filter: `user_id=eq.${n.user.id}`,
        },
        (p) => applyToNetwork("membership", p.new as NetworkRow),
      )
      .on("postgres_changes", { event: "INSERT", schema: "public", table: "poll_votes" }, (p) =>
        applyToNetwork("votes", p.new as NetworkRow),
      )
      .on(
        "postgres_changes",
        {
          event: "INSERT",
          schema: "public",
          table: "notifications",
          filter: `user_id=eq.${n.user.id}`,
        },
        (payload) => {
          const incoming = payload.new as NetworkData["notifications"][number];
          qc.setQueryData(["network"], (previous: NetworkData | undefined) =>
            previous
              ? {
                  ...previous,
                  notifications: [
                    incoming,
                    ...previous.notifications.filter((item) => item.id !== incoming.id),
                  ].slice(0, 100),
                }
              : previous,
          );
          const rawBody =
            payload.new && typeof payload.new === "object" && "body" in payload.new
              ? String(payload.new["body"])
              : "";
          if (rawBody) {
            const notifId =
              payload.new && typeof payload.new === "object" && "id" in payload.new
                ? payload.new["id"]
                : undefined;
            void showPwaNotification({
              title: "HELVETICA",
              body: formatPushBody(rawBody),
              url: notificationDestination(rawBody),
              ...(notifId ? { tag: `notif-${String(notifId)}` } : {}),
            });
          }
        },
      )
      .subscribe();
    return () => {
      supabase.removeChannel(channel);
    };
  }, [qc, n.user.id]);
  // Aviso de apertura de la tienda: a las 23:00, o al abrir la app si estaba cerrada.
  const myName = me?.display_name || me?.username || "Hola";
  useEffect(() => {
    const key = `helvetica-tienda-aviso-v1:${n.user.id}`;
    const fire = () => {
      try {
        if (localStorage.getItem(key)) return true;
      } catch {
        /* sin almacenamiento: avisa igualmente */
      }
      void showPwaNotification({
        title: "HELVETICA",
        body: `${myName}, ¡ENTRA A LA TIENDA!`,
        url: "/tienda",
        tag: "tienda-abierta",
      }).then((ok) => {
        if (!ok) return;
        try {
          localStorage.setItem(key, "1");
        } catch {
          /* ignorar */
        }
      });
      return true;
    };
    const check = () => {
      if (storeIsOpen()) {
        fire();
        return true;
      }
      return false;
    };
    if (check()) return;
    const timer = setInterval(() => check() && clearInterval(timer), 5000);
    const onVisible = () => document.visibilityState === "visible" && check();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [n.user.id, myName]);
  useEffect(() => {
    if (!showPresence) return;
    const beat = () =>
      supabase.from("profiles").update({ last_seen: new Date().toISOString() }).eq("id", n.user.id);
    void beat();
    const timer = setInterval(beat, 60000);
    return () => clearInterval(timer);
  }, [showPresence, n.user.id]);
  useEffect(() => {
    const fn = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === "k") {
        e.preventDefault();
        setSearch((s) => !s);
      }
      if (e.key === "Escape") {
        setMenu(false);
        setSearch(false);
        setProfileModalId(null);
      }
    };
    const onOpenProfile = (e: Event) => {
      const id = (e as CustomEvent<string>).detail;
      if (id) setProfileModalId(id);
    };
    window.addEventListener("keydown", fn);
    window.addEventListener("helvetica:open-profile", onOpenProfile);
    return () => {
      window.removeEventListener("keydown", fn);
      window.removeEventListener("helvetica:open-profile", onOpenProfile);
    };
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
      <InAppToasts />
      <IconPopup />
      <WrappedGate />
      <UpdatePopup userId={n.user.id} name={me?.display_name || me?.username || "Hola"} />
      {navidad && (
        <div className="navidad-snow" aria-hidden="true">
          {SNOWFLAKES.map((flake) => (
            <span
              key={flake.id}
              className="snowflake"
              style={
                {
                  "--x": flake.x,
                  "--size": flake.size,
                  "--dur": flake.dur,
                  "--delay": flake.delay,
                  "--drift": flake.drift,
                  "--opacity": flake.opacity,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}
      <nav className="mobile-tabs" aria-label="Navegación móvil" ref={dockRef}>
        {navItems
          .filter(({ to }) => ["/home", "/wall", "/chats", "/dump"].includes(to))
          .map(({ to, label, icon: Icon }) => (
            <Link key={to} to={to} preload="intent" activeProps={{ className: "active" }}>
              <span className="mobile-tab-icon">
                <Icon size={20} strokeWidth={1.9} />
              </span>
              <span>{label === "INICIO" ? "INICIO" : label === "EL MURO" ? "MURO" : label}</span>
            </Link>
          ))}
        <button
          type="button"
          className={menu ? "mobile-more-tab active" : "mobile-more-tab"}
          aria-label="Abrir menú completo"
          aria-expanded={menu}
          onClick={() => setMenu((open) => !open)}
        >
          <span className="mobile-tab-icon">
            <MoreHorizontal size={21} strokeWidth={2} />
          </span>
          <span>MÁS</span>
        </button>
      </nav>
      {menu && (
        <button className="mobile-scrim" aria-label="Cerrar menú" onClick={() => setMenu(false)} />
      )}
      <aside className={`sidebar ${menu ? "sidebar-open" : ""}`}>
        <span className="mobile-sheet-handle" aria-hidden="true" />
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
            <b>
              {me?.username} <StreakBadge userId={me?.id} />
            </b>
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
        <header className="topbar">
          <div className="mobile-topbar-left">
            <Link
              to="/settings"
              className="icon-button mobile-topbar-settings"
              aria-label="Ajustes"
            >
              <Settings size={18} />
            </Link>
            <a
              className="icon-button mobile-topbar-playlist"
              aria-label="Playlist de Helvetica en Spotify"
              title={PLAYLIST_URL ? "Playlist de Helvetica" : "Falta el enlace de la playlist"}
              aria-disabled={!PLAYLIST_URL}
              {...(PLAYLIST_URL
                ? { href: PLAYLIST_URL, target: "_blank", rel: "noreferrer" }
                : { onClick: (event: React.MouseEvent) => event.preventDefault() })}
            >
              <svg
                width="20"
                height="20"
                viewBox="0 0 24 24"
                aria-hidden="true"
                fill="currentColor"
              >
                <path d="M12 0C5.4 0 0 5.4 0 12s5.4 12 12 12 12-5.4 12-12S18.66 0 12 0zm5.52 17.34a.75.75 0 0 1-1.03.25c-2.82-1.72-6.36-2.11-10.54-1.16a.75.75 0 1 1-.33-1.46c4.57-1.05 8.5-.6 11.66 1.34.35.21.46.67.24 1.03zm1.47-3.27a.94.94 0 0 1-1.29.31c-3.23-1.98-8.15-2.56-11.97-1.4a.94.94 0 1 1-.55-1.8c4.36-1.32 9.78-.68 13.5 1.6.44.27.58.85.31 1.29zm.13-3.4C15.24 8.4 8.85 8.19 5.16 9.31a1.12 1.12 0 1 1-.65-2.15c4.24-1.29 11.29-1.04 15.74 1.6a1.12 1.12 0 0 1-1.13 1.93z" />
              </svg>
            </a>
          </div>
          <Link to="/home" className="wordmark mobile-topbar-logo">
            HELVETICA<span>®</span>
          </Link>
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
                const nextTheme = prefRecord["theme"] === "light" ? "dark" : "light";
                qc.setQueryData(["network"], (prev: typeof n | undefined) => {
                  if (!prev) return prev;
                  return {
                    ...prev,
                    profiles: prev.profiles.map((p) =>
                      p.id === n.user.id
                        ? { ...p, preferences: { ...prefRecord, theme: nextTheme } }
                        : p,
                    ),
                  };
                });
                await supabase
                  .from("profiles")
                  .update({ preferences: { ...prefRecord, theme: nextTheme } })
                  .eq("id", n.user.id);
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
            <button
              className="icon-button mobile-theme-cycle"
              aria-label={`Tema: ${THEME_MODES[themeMode]!.name}. Pulsa para cambiar`}
              title={THEME_MODES[themeMode]!.name}
              onClick={cycleTheme}
            >
              {(() => {
                const ThemeIcon = THEME_MODES[themeMode]!.Icon;
                return <ThemeIcon size={18} />;
              })()}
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
        <div
          className={`pull-indicator ${refreshing ? "spinning" : ""}`}
          style={{
            transform: `translate(-50%, ${pull - 48}px) rotate(${pull * 4}deg)`,
            opacity: Math.min(1, pull / 60),
          }}
          aria-hidden="true"
        >
          <span>H</span>
        </div>
        <main className="main-content">
          <div key={pathname} className="page-enter">
            {children}
          </div>
        </main>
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
      {profileModalId &&
        (() => {
          const target = n.profiles.find((p) => p.id === profileModalId);
          if (!target) return null;
          const online =
            Boolean(target.last_seen) &&
            Date.now() - new Date(target.last_seen as string).getTime() < 130000;
          const postCount = n.posts.filter((p) => p.author_id === target.id && !p.anonymous).length;
          return (
            <div className="modal-backdrop" onClick={() => setProfileModalId(null)}>
              <section
                className="search-modal profile-modal"
                role="dialog"
                aria-label={`Perfil de ${target.username}`}
                onClick={(e) => e.stopPropagation()}
              >
                <div className="modal-heading">
                  <span className="section-code">EL CÍRCULO ÍNTIMO</span>
                  <button
                    className="icon-button"
                    aria-label="Cerrar perfil"
                    onClick={() => setProfileModalId(null)}
                  >
                    <X size={18} />
                  </button>
                </div>
                <Banner profile={target} className="profile-modal-banner" />
                <Avatar profile={target} size="large" />
                <h2>
                  {target.display_name || target.username} <StreakBadge userId={target.id} />
                </h2>
                <p className="profile-handle">
                  @{target.username} ·{" "}
                  <span className={online ? "member-online" : "member-offline"}>
                    {online ? "● EN LÍNEA" : "○ DESCONECTADO"}
                  </span>
                </p>
                {target.status && <p className="profile-status">{target.status}</p>}
                <p className="profile-bio">{target.bio || "Hay cosas que es mejor no decir."}</p>
                <p className="tiny-label">
                  {postCount} PUBLICACIONES · DESDE{" "}
                  {new Date(target.created_at).toLocaleDateString("es-ES")}
                </p>
              </section>
            </div>
          );
        })()}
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
