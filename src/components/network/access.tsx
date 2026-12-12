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
      const { error: sessionError } = await supabase.auth.setSession(tokens);
      if (sessionError) throw sessionError;
      setOpening(true);
      await new Promise((resolve) => window.setTimeout(resolve, 980));
      await navigate({ to: "/home" });
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo acceder a la red.");
    } finally {
      setBusy(false);
    }
  }
  return (
    <main
      className={`access-page ${intro ? "intro-sequence" : ""} ${opening ? "vault-opening" : ""}`}
    >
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
                  {opening ? "YA ESTÁS" : "CONOCES"}
                  <br />
                  {opening ? "DENTRO." : "LA ENTRADA."}
                </>
              )}
            </h2>
            <p>
              {intro
                ? "Un mundo privado, sin público ni extraños. Solo lo que queda entre nosotros."
                : opening
                  ? `Bienvenido/a, ${username.trim()}. La red ya es tuya.`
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
            ) : opening ? (
              <div className="vault-welcome" role="status">
                <span className="status-dot" />
                HELVETICA / SESIÓN ABIERTA
              </div>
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
                  {busy ? "VERIFICANDO IDENTIDAD…" : "ACCEDER A LA RED"}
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
