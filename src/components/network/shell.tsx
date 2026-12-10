import { useEffect, useState, type ReactNode } from "react";
import { Link, useNavigate, useRouter } from "@tanstack/react-router";
import { useSuspenseQuery, useQueryClient } from "@tanstack/react-query";
import {
  Home,
  Rows3,
  MessagesSquare,
  Moon,
  ScanFace,
  ChartNoAxesColumn,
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
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { networkQuery } from "@/lib/network-data";
import type { Profile } from "@/lib/network";
export const navItems = [
  { to: "/home", label: "HOME", icon: Home },
  { to: "/wall", label: "THE WALL", icon: Rows3 },
  { to: "/chats", label: "CHATS", icon: MessagesSquare },
  { to: "/after-hours", label: "AFTER HOURS", icon: Moon },
  { to: "/confessions", label: "CONFESSIONS", icon: ScanFace },
  { to: "/polls", label: "POLLS", icon: ChartNoAxesColumn },
  { to: "/members", label: "MEMBERS", icon: Users },
  { to: "/notifications", label: "NOTIFICATIONS", icon: Bell },
  { to: "/settings", label: "SETTINGS", icon: Settings },
] as const;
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
        <img src={url} width={48} height={48} alt={profile?.username ?? "Member"} />
      ) : (
        (profile?.username.slice(0, 1).toUpperCase() ?? "?")
      )}
    </span>
  );
}
export function Shell({
  children,
  title,
  number,
}: {
  children: ReactNode;
  title: string;
  number: string;
}) {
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
          .toLocaleDateString("en-GB", { day: "2-digit", month: "short", year: "numeric" })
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
      className={`network-app ${preferences && typeof preferences === "object" && !Array.isArray(preferences) && preferences["theme"] === "contrast" ? "contrast-theme" : ""}`}
    >
      <aside className={`sidebar ${menu ? "sidebar-open" : ""}`}>
        <Link to="/home" className="wordmark sidebar-logo">
          HELVETICA<span>®</span>
        </Link>
        <div className="sidebar-sub">THE UNDERGROUND</div>
        <button
          className="mobile-close icon-button"
          aria-label="Close navigation"
          onClick={() => setMenu(false)}
        >
          <X size={20} />
        </button>
        <div className="sidebar-network">
          <span className="status-dot" />
          <span>PRIVATE NETWORK</span>
          <Lock size={12} />
        </div>
        <nav>
          {navItems.map((item, i) => (
            <Link
              key={item.to}
              to={item.to}
              onClick={() => setMenu(false)}
              className="nav-link"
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
          YOUR CIRCLE.
          <br />
          YOUR SECRETS.
          <span>
            WHAT HAPPENS HERE,
            <br />
            STAYS HERE.
          </span>
          <ArrowUpRight size={25} />
        </div>
        <div className="sidebar-bottom">
          <Avatar profile={me} />
          <div>
            <b>{me?.username}</b>
            <span>
              <i className="status-dot" /> INSIDE THE CIRCLE
            </span>
          </div>
          <button className="icon-button" aria-label="Sign out" onClick={logout}>
            <LogOut size={17} />
          </button>
        </div>
      </aside>
      <div className="main-container">
        <header className="topbar">
          <div className="breadcrumb">
            <button
              aria-label="Open navigation"
              className="icon-button mobile-menu"
              onClick={() => setMenu(true)}
            >
              <Menu size={19} />
            </button>
            <span>THE NETWORK</span>
            <span>/</span>
            <b>{title}</b>
          </div>
          <div className="topbar-right">
            <span className="date-display">{clock}</span>
            <button
              className="search-trigger"
              aria-label="Search network"
              onClick={() => setSearch(true)}
            >
              <Search size={16} />
              <span>Search the network</span>
              <kbd>⌘ K</kbd>
            </button>
            <Link to="/notifications" className="icon-button bell-link" aria-label="Notifications">
              <Bell size={18} />
              {unread > 0 && <i />}
            </Link>
            <Link to="/settings">
              <Avatar profile={me} size="small" />
            </Link>
          </div>
        </header>
        <main className="main-content">
          <div className="page-eyebrow">
            <span className="red-line" /> {number} / {title}
            <span className="page-private">
              <Lock size={10} /> MEMBERS ONLY
            </span>
          </div>
          {children}
        </main>
        <footer className="main-footer">
          <span>HELVETICA © 2026</span>
          <span>NOBODY TALKS. EVERYBODY KNOWS.</span>
          <span className="footer-secure">
            <Lock size={10} /> PRIVATE NETWORK
          </span>
        </footer>
      </div>
      {search && (
        <div className="modal-backdrop" onClick={() => setSearch(false)}>
          <section
            className="search-modal"
            role="dialog"
            aria-label="Search the network"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-heading">
              <h2>FIND IT. KEEP IT QUIET.</h2>
              <button
                className="icon-button"
                aria-label="Close search"
                onClick={() => setSearch(false)}
              >
                <X size={20} />
              </button>
            </div>
            <input
              autoFocus
              aria-label="Global search"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search members, posts, conversations…"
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
                  .filter((p) => p.body.toLowerCase().includes(q.toLowerCase()))
                  .map((p) => (
                    <Link
                      to={p.category === "CONFESSIONS" ? "/confessions" : "/wall"}
                      key={p.id}
                      onClick={() => setSearch(false)}
                    >
                      {p.body.slice(0, 100)}
                      <ArrowRight size={16} />
                    </Link>
                  ))}
                {n.conversations
                  .filter((c) => c.name.toLowerCase().includes(q.toLowerCase()))
                  .map((c) => (
                    <Link
                      to={c.kind === "room" ? "/after-hours" : "/chats"}
                      key={c.id}
                      onClick={() => setSearch(false)}
                    >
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
      <h2>THE NETWORK NEEDS A MOMENT.</h2>
      <p>{error instanceof Error ? error.message : "Unable to load this page."}</p>
      <button className="primary-button" onClick={() => window.location.reload()}>
        TRY AGAIN <ArrowRight size={16} />
      </button>
    </div>
  );
}
