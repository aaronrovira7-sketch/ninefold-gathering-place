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
          <span className="eyebrow">WELCOME BACK, {me?.username.toUpperCase()}.</span>
          <h1>
            YOU'RE IN.
            <br />
            <span>KEEP IT THAT WAY.</span>
          </h1>
          <p>Your people. Your stories. Nothing leaves this circle.</p>
        </div>
        <div className="welcome-stamp">
          <span className="stamp-small">THE UNDERGROUND</span>
          <span className="stamp-nine">09</span>
          <span className="stamp-small">ACCESS IS A PRIVILEGE</span>
          <div className="stamp-corner" />
        </div>
      </div>
      <section className="stats-grid">
        <Link to="/members" className="stat">
          <span>
            INSIDE THE CIRCLE <Users size={15} />
          </span>
          <div>
            09<small>/ 09 MEMBERS</small>
          </div>
          <p>
            <i className="status-dot" />
            {online.length} online right now
          </p>
        </Link>
        <Link to="/wall" className="stat">
          <span>
            WORDS ON THE WALL <Rows3 size={15} />
          </span>
          <div>
            {String(posts.length).padStart(2, "0")}
            <small>POSTS</small>
          </div>
          <p>
            Nothing goes unnoticed <ArrowUpRight size={12} />
          </p>
        </Link>
        <Link to="/chats" className="stat">
          <span>
            PRIVATE CONVERSATIONS <MessagesSquare size={15} />
          </span>
          <div>
            {String(n.conversations.filter((c) => c.kind !== "room").length).padStart(2, "0")}
            <small>CONVERSATIONS</small>
          </div>
          <p>
            Between you and them <ArrowUpRight size={12} />
          </p>
        </Link>
        <Link to="/notifications" className="stat">
          <span>
            NETWORK ACTIVITY <Activity size={15} />
          </span>
          <div>
            {String(n.notifications.filter((x) => !x.read).length).padStart(2, "0")}
            <small>UNREAD</small>
          </div>
          <p>
            The circle never sleeps <ArrowUpRight size={12} />
          </p>
        </Link>
      </section>
      <div className="home-grid">
        <div className="home-feed">
          <div className="block-heading">
            <h2>
              THE LATEST WHISPERS
              <span className="tiny-square" />
            </h2>
            <Link to="/wall">
              THE WALL <ArrowUpRight size={15} />
            </Link>
          </div>
          <Composer />
          {posts.slice(0, 3).map((p) => (
            <PostCard key={p.id} post={p} />
          ))}
          {!posts.length && (
            <div className="first-whisper panel">
              <span className="section-code">[ THE BEGINNING OF SOMETHING ]</span>
              <h3>
                EVERY SECRET
                <br />
                STARTS WITH
                <br />
                <span>A WHISPER.</span>
              </h3>
              <p>The wall is quiet. Make the first move.</p>
              <ArrowUpRight className="whisper-arrow" size={62} />
            </div>
          )}
          <Link className="full-wall-link" to="/wall">
            NOTHING TO HIDE. EVERYTHING TO SHARE. <ArrowRight size={17} />
          </Link>
          <div className="block-heading recent-heading">
            <h2>BETWEEN US.</h2>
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
                  <span>PRIVATE CONVERSATION</span>
                </div>
                <ArrowUpRight size={18} />
              </Link>
            ))}
          {!n.conversations.filter((c) => c.kind !== "room").length && (
            <div className="quiet-message panel">
              <MessagesSquare size={22} />
              <p>Some conversations deserve a private room.</p>
              <Link to="/chats">
                START ONE <ArrowUpRight size={14} />
              </Link>
            </div>
          )}
        </div>
        <aside className="home-right">
          <section className="panel members-widget">
            <div className="panel-heading">
              THE INNER CIRCLE <span>09</span>
            </div>
            <p className="widget-subtitle">No one else gets it. They do.</p>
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
                    {online.some((o) => o.id === p.id) ? "ONLINE" : "OFFLINE"}
                  </span>
                </Link>
              ))}
            </div>
            <Link className="widget-link" to="/members">
              ALL NINE IDENTITIES <ArrowUpRight size={14} />
            </Link>
          </section>
          <Link to="/after-hours" className="after-hours-promo">
            <div>
              <Moon size={16} />
              <span>WHEN THE LIGHTS GO OUT</span>
              <ArrowUpRight size={17} />
            </div>
            <h3>
              AFTER
              <br />
              HOURS<span>↗</span>
            </h3>
            <p>Good company. Questionable hours.</p>
            <span className="room-chip">
              {n.conversations.filter((c) => c.kind === "room").length} ROOMS / MEMBERS ONLY
            </span>
          </Link>
          <section className="panel trending-widget">
            <div className="panel-heading">
              <span>
                <Flame size={14} /> UNDER THE RADAR
              </span>
              <span>↗</span>
            </div>
            {posts.length ? (
              ["TEA", "BREAKING", "GENERAL"].map((c) => (
                <Link to="/wall" search={{ category: c }} key={c}>
                  <span>#{c.toLowerCase()}</span>
                  <span>{posts.filter((p) => p.category === c).length} posts</span>
                </Link>
              ))
            ) : (
              <p>The next hot topic is yours to start.</p>
            )}
          </section>
          <div className="network-disclaimer">
            <Lock size={13} />
            <p>
              What happens in HELVETICA
              <br />
              stays in HELVETICA.
            </p>
          </div>
        </aside>
      </div>
    </>
  );
}
