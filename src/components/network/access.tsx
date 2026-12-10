import { useState } from "react";
import { Link, useNavigate, useHydrated } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { ArrowUpRight, ArrowRight, Eye, EyeOff, Lock, ShieldCheck, Asterisk } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { accessNetwork } from "@/lib/access.functions";
export function Access({ intro = false }: { intro?: boolean }) {
  const [show, setShow] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const access = useServerFn(accessNetwork);
  const navigate = useNavigate();
  const hydrated = useHydrated();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const tokens = await access({ data: { username, password } });
      const { error: sessionError } = await supabase.auth.setSession(tokens);
      if (sessionError) throw sessionError;
      await navigate({ to: "/home" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to access the network.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main className={`access-page ${intro ? "intro-sequence" : ""}`}>
      {intro && (
        <div className="initializing-line" aria-hidden="true">
          <span>SYSTEM INITIALIZING</span>
        </div>
      )}
      <header className="access-top">
        <Link to="/" className="wordmark">
          HELVETICA<span>®</span>
        </Link>
        <span className="eyebrow">THE UNDERGROUND / EST. 2026</span>
        <span className="private-label">
          <span className="status-dot" /> PRIVATE NETWORK
        </span>
      </header>
      <div className="access-grid">
        <section className="access-art">
          <div className="art-kicker">
            <span className="red-line" /> NOT FOR EVERYONE. JUST FOR US.
          </div>
          <h1>
            NOBODY
            <br />
            TALKS.
            <br />
            <span>EVERYBODY</span>
            <br />
            <span>KNOWS.</span>
          </h1>
          <div className="orbital-art" aria-hidden="true">
            <div className="orbital-core">
              H<span>9</span>
            </div>
            <div className="orbit orbit-one" />
            <div className="orbit orbit-two" />
            <div className="orbit orbit-three" />
            <i />
            <b>THE CIRCLE IS CLOSED.</b>
          </div>
          <div className="art-footer">
            <span>
              NINE IDENTITIES.
              <br />
              ONE SECRET WORLD.
            </span>
            <ArrowUpRight size={36} />
          </div>
        </section>
        <section className="access-panel">
          <div className="access-panel-top">
            <span className="eyebrow">RESTRICTED AREA</span>
            <Lock size={16} />
          </div>
          <div className="access-content">
            <span className="section-code">
              {intro ? "[ 00 — THE BEGINNING ]" : "[ 01 — AUTHENTICATION ]"}
            </span>
            <Asterisk className="access-asterisk" size={45} />
            <h2>
              {intro ? (
                <>
                  YOUR CIRCLE.
                  <br />
                  YOUR SECRETS.
                </>
              ) : (
                <>
                  YOU KNOW
                  <br />
                  THE WAY IN.
                </>
              )}
            </h2>
            <p>
              {intro
                ? "A private world for the nine of us. No audience. No outsiders. Just the things that stay between us."
                : "Nine members. No outsiders.\nYour identity is your invitation."}
            </p>
            {intro ? (
              <>
                <Link className="primary-button enter-button" to="/auth">
                  ENTER THE NETWORK <ArrowUpRight size={19} />
                </Link>
                <Link className="skip-link" to="/auth">
                  SKIP INTRO <ArrowRight size={14} />
                </Link>
              </>
            ) : (
              <form onSubmit={submit}>
                <label htmlFor="username">
                  YOUR IDENTITY <span>01</span>
                </label>
                <input
                  id="username"
                  placeholder="Enter your username"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  maxLength={30}
                  required
                />
                <label htmlFor="password">
                  YOUR PASSWORD <span>02</span>
                </label>
                <div className="password-field">
                  <input
                    id="password"
                    placeholder="Keep it between us"
                    type={show ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    maxLength={128}
                    required
                  />
                  <button
                    type="button"
                    aria-label={show ? "Hide password" : "Show password"}
                    onClick={() => setShow(!show)}
                  >
                    {show ? <EyeOff size={17} /> : <Eye size={17} />}
                  </button>
                </div>
                {error && (
                  <div role="alert" className="form-error">
                    {error}
                  </div>
                )}
                <button className="primary-button" disabled={busy || !hydrated}>
                  {busy ? "VERIFYING IDENTITY…" : "ACCESS NETWORK"}
                  <ArrowUpRight size={19} />
                </button>
              </form>
            )}
            <div className="access-security">
              <ShieldCheck size={15} />
              <span>PRIVATE BY DESIGN. ALWAYS.</span>
            </div>
          </div>
          <div className="access-panel-bottom">
            <span>ACCESS IS A PRIVILEGE.</span>
            <span>09 / 09</span>
          </div>
        </section>
      </div>
      <footer className="access-bottom">
        <span>© 2026 HELVETICA. ALL SECRETS RESERVED.</span>
        <span>
          WHAT HAPPENS HERE, STAYS HERE. <span className="tiny-square" />
        </span>
      </footer>
    </main>
  );
}
