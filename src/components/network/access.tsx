import { useState } from "react";
import { Link, useNavigate, useHydrated } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import {
  ArrowRight,
  ArrowUpRight,
  Asterisk,
  Eye,
  EyeOff,
  KeyRound,
  LoaderCircle,
  Lock,
  ShieldCheck,
  UserRound,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { accessNetwork } from "@/lib/access.functions";
export function Access({ intro = false }: { intro?: boolean }) {
  const [show, setShow] = useState(false);
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [opening, setOpening] = useState(false);
  const access = useServerFn(accessNetwork);
  const navigate = useNavigate();
  const hydrated = useHydrated();
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    try {
      const tokens = await access({ data: { username, password } });
      setOpening(true);
      const { error: sessionError } = await supabase.auth.setSession(tokens);
      if (sessionError) throw sessionError;
      await navigate({ to: "/home" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo acceder a la red.");
    } finally {
      setBusy(false);
      setOpening(false);
    }
  }
  if (!intro) {
    return (
      <main className="auth-page">
        <header className="auth-header">
          <Link to="/" className="auth-brand" aria-label="HELVETICA, volver al inicio">
            <span className="auth-brand-symbol" aria-hidden="true">
              H
            </span>
            <span className="auth-brand-name">
              HELVETICA<sup>®</sup>
            </span>
          </Link>
          <span className="auth-header-note">
            EL SUBSUELO <i aria-hidden="true">·</i> DESDE 2026
          </span>
          <span className="auth-private-mark">
            <i aria-hidden="true" /> RED PRIVADA
          </span>
        </header>

        <div className="auth-layout">
          <section className="auth-story" aria-labelledby="auth-story-title">
            <p className="auth-eyebrow">
              <i aria-hidden="true" /> UN ESPACIO PARA LOS TUYOS
            </p>
            <h1 id="auth-story-title">
              Lo que importa
              <br />
              <em>se queda aquí.</em>
            </h1>
            <p className="auth-story-copy">
              Una red privada para compartir, hablar y guardar momentos con tu círculo.
            </p>

            <div className="auth-visual" aria-hidden="true">
              <span className="auth-visual-grid" />
              <span className="auth-visual-orbit auth-visual-orbit-one" />
              <span className="auth-visual-orbit auth-visual-orbit-two" />
              <span className="auth-visual-node auth-visual-node-one" />
              <span className="auth-visual-node auth-visual-node-two" />
              <span className="auth-visual-monogram">H</span>
              <span className="auth-visual-caption">
                <b>HELVETICA</b>
                <small>PRIVATE NETWORK</small>
              </span>
              <span className="auth-visual-index">CÍRCULO / 01</span>
            </div>

            <div className="auth-story-note">
              <span aria-hidden="true" />
              LO QUE PASA AQUÍ, SE QUEDA AQUÍ.
            </div>
          </section>

          <section className="auth-panel" aria-labelledby="auth-title">
            <div className="auth-panel-header">
              <span className="auth-panel-icon" aria-hidden="true">
                <Lock size={16} strokeWidth={1.8} />
              </span>
              <span className="auth-panel-label">ACCESO PRIVADO</span>
              <span className="auth-panel-step">
                01 <i aria-hidden="true">/</i> 01
              </span>
            </div>

            <div className="auth-panel-content">
              <span className="auth-panel-kicker">QUÉ BUENO TENERTE AQUÍ</span>
              <h2 id="auth-title">Entra en tu círculo.</h2>
              <p className="auth-panel-description">
                Usa tu nombre de usuario y contraseña para continuar.
              </p>

              <form className="auth-form" onSubmit={submit} aria-busy={busy}>
                <div className="auth-field">
                  <label htmlFor="username">Usuario</label>
                  <div className="auth-input-wrap">
                    <UserRound size={17} aria-hidden="true" />
                    <input
                      id="username"
                      className="auth-input"
                      placeholder="Tu nombre de usuario"
                      autoComplete="username"
                      autoCapitalize="none"
                      spellCheck={false}
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      maxLength={30}
                      required
                    />
                  </div>
                </div>

                <div className="auth-field">
                  <label htmlFor="password">Contraseña</label>
                  <div className="auth-input-wrap auth-password-wrap">
                    <KeyRound size={17} aria-hidden="true" />
                    <input
                      id="password"
                      className="auth-input"
                      placeholder="Tu contraseña"
                      type={show ? "text" : "password"}
                      autoComplete="current-password"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      maxLength={128}
                      required
                    />
                    <button
                      className="auth-password-toggle"
                      type="button"
                      aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
                      aria-pressed={show}
                      onClick={() => setShow(!show)}
                    >
                      {show ? <EyeOff size={18} /> : <Eye size={18} />}
                    </button>
                  </div>
                </div>

                {error && (
                  <div id="auth-error" className="auth-error" role="alert">
                    <span aria-hidden="true">!</span>
                    {error}
                  </div>
                )}

                <button className="auth-submit" type="submit" disabled={busy || !hydrated}>
                  <span aria-live="polite">
                    {busy
                      ? opening
                        ? "Abriendo tu espacio…"
                        : "Comprobando identidad…"
                      : "Entrar en mi círculo"}
                  </span>
                  <span className="auth-submit-icon" aria-hidden="true">
                    {busy ? (
                      <LoaderCircle className="auth-spinner" size={19} />
                    ) : (
                      <ArrowRight size={19} />
                    )}
                  </span>
                </button>
              </form>

              <div className="auth-assurance">
                <ShieldCheck size={17} aria-hidden="true" />
                <span>Un espacio privado para miembros de tu círculo.</span>
              </div>
            </div>
          </section>
        </div>

        <footer className="auth-footer">
          <span>© 2026 HELVETICA</span>
          <span>UNA RED PRIVADA PARA TU CÍRCULO</span>
        </footer>
      </main>
    );
  }

  return (
    <main className={`access-page ${intro ? "intro-sequence" : ""}`}>
      {intro && (
        <div className="initializing-line" aria-hidden="true">
          <span>INICIANDO SISTEMA</span>
        </div>
      )}
      <header className="access-top">
        <Link to="/" className="wordmark">
          HELVETICA<span>®</span>
        </Link>
        <span className="eyebrow">EL SUBSUELO / DESDE 2026</span>
        <span className="private-label">
          <span className="status-dot" /> RED PRIVADA
        </span>
      </header>
      <div className="access-grid">
        <section className="access-art">
          <div className="art-kicker">
            <span className="red-line" /> NO ES PARA TODOS. SOLO PARA NOSOTROS.
          </div>
          <h1>
            NADIE
            <br />
            HABLA.
            <br />
            <span>TODOS</span>
            <br />
            <span>LO SABEN.</span>
          </h1>
          <section className="halftone-readout" aria-label="Paleta tramada de la red privada">
            <div className="halftone-readout-heading">
              <span>TRAMA / HELVETICA</span>
              <span>04 TONOS</span>
            </div>
            <div className="halftone-spectrum" aria-hidden="true">
              <i />
            </div>
            <div className="halftone-readout-legend">
              <span>CYAN</span>
              <span>MORADO</span>
              <span>ROSA</span>
              <span>NARANJA</span>
            </div>
          </section>

          <div className="art-footer">
            <span>
              TU CÍRCULO.
              <br />
              TU MUNDO SECRETO.
            </span>
            <ArrowUpRight size={36} />
          </div>
        </section>
        <section className="access-panel">
          <div className="access-panel-top">
            <span className="eyebrow">ZONA RESTRINGIDA</span>
            <Lock size={16} />
          </div>
          {!intro && (
            <div className="vault-stage" aria-hidden="true">
              <div className="vault-interior" />
              <div className="vault-door">
                <span className="vault-wheel">
                  <i />
                </span>
                <span className="vault-bolt vault-bolt-one" />
                <span className="vault-bolt vault-bolt-two" />
                <span className="vault-bolt vault-bolt-three" />
                <span className="vault-bolt vault-bolt-four" />
              </div>
            </div>
          )}
          <div className="access-content">
            <span className="section-code">
              {intro ? "[ 00 — EL COMIENZO ]" : "[ 01 — IDENTIFICACIÓN ]"}
            </span>
            <Asterisk className="access-asterisk" size={45} />
            <h2>
              {intro ? (
                <>
                  TU CÍRCULO.
                  <br />
                  TUS SECRETOS.
                </>
              ) : (
                <>
                  CONOCES
                  <br />
                  LA ENTRADA.
                </>
              )}
            </h2>
            <p>
              {intro
                ? "Un mundo privado, sin público ni extraños. Solo lo que queda entre nosotros."
                : "Tu identidad es tu invitación. Lo de dentro, solo para ti."}
            </p>
            {intro ? (
              <>
                <Link className="primary-button enter-button" to="/auth">
                  ENTRAR EN LA RED <ArrowUpRight size={19} />
                </Link>
                <Link className="skip-link" to="/auth">
                  SALTAR INTRO <ArrowRight size={14} />
                </Link>
              </>
            ) : (
              <form onSubmit={submit}>
                <label htmlFor="username">TU IDENTIDAD</label>
                <input
                  id="username"
                  placeholder="Introduce tu usuario"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  maxLength={30}
                  required
                />
                <label htmlFor="password">TU CONTRASEÑA</label>
                <div className="password-field">
                  <input
                    id="password"
                    placeholder="Que quede entre nosotros"
                    type={show ? "text" : "password"}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    maxLength={128}
                    required
                  />
                  <button
                    type="button"
                    aria-label={show ? "Ocultar contraseña" : "Mostrar contraseña"}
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
                  {busy
                    ? opening
                      ? "ABRIENDO LA RED…"
                      : "VERIFICANDO IDENTIDAD…"
                    : "ACCEDER A LA RED"}
                  <ArrowUpRight size={19} />
                </button>
              </form>
            )}
            <div className="access-security">
              <ShieldCheck size={15} />
              <span>PRIVADA POR NATURALEZA. SIEMPRE.</span>
            </div>
          </div>
          <div className="access-panel-bottom">
            <span>EL ACCESO ES UN PRIVILEGIO.</span>
            <span>ACCESO CIFRADO</span>
          </div>
        </section>
      </div>
      <footer className="access-bottom">
        <span>© 2026 HELVETICA.</span>
        <span>
          LO QUE PASA AQUÍ, SE QUEDA AQUÍ. <span className="tiny-square" />
        </span>
      </footer>
    </main>
  );
}
