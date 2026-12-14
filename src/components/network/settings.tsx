import { useEffect, useState, useRef } from "react";
import { useQueryClient, useQuery } from "@tanstack/react-query";
import { useNavigate } from "@tanstack/react-router";
import {
  ArrowUpRight,
  ShieldCheck,
  Lock,
  LogOut,
  ImagePlus,
  Check,
  Smartphone,
  Music2,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { passwordIssue } from "@/lib/network";
import { startSpotifyConnect } from "@/lib/spotify";
import { asPreferences, SPOTIFY_LIVE_KEY, SPOTIFY_NOW_KEY } from "@/lib/spotify-now";
import { spotifyClientIdFn, spotifyDisconnectFn, spotifyStatusFn } from "@/lib/spotify.functions";
import { useNetwork, SectionTitle, Avatar } from "./shell";
import { uploadImage } from "./wall";
import { appIsInstalled, installPromptAvailable, requestAppInstall } from "@/lib/install-app";
export function SettingsPage() {
  const n = useNetwork();
  const me = n.profiles.find((p) => p.id === n.user.id);
  const qc = useQueryClient();
  const navigate = useNavigate();
  const [name, setName] = useState(me?.display_name ?? "");
  const [bio, setBio] = useState(me?.bio ?? "");
  const [status, setStatus] = useState(me?.status ?? "");
  const [current, setCurrent] = useState("");
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [installReady, setInstallReady] = useState(false);
  const [installed, setInstalled] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    const update = () => {
      setInstallReady(installPromptAvailable());
      setInstalled(appIsInstalled());
    };
    update();
    window.addEventListener("helvetica-install-available", update);
    window.addEventListener("appinstalled", update);
    return () => {
      window.removeEventListener("helvetica-install-available", update);
      window.removeEventListener("appinstalled", update);
    };
  }, []);
  const prefs = me?.preferences;
  const pref = (key: string) =>
    prefs && typeof prefs === "object" && !Array.isArray(prefs) ? prefs[key] !== false : true;
  async function save(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError("");
    setMessage("");
    const { error } = await supabase
      .from("profiles")
      .update({ display_name: name.trim(), bio: bio.trim(), status: status.trim() })
      .eq("id", n.user.id);
    if (error) setError(error.message);
    else {
      setMessage("Tu identidad se ha actualizado.");
      await qc.invalidateQueries({ queryKey: ["network"] });
    }
    setBusy(false);
  }
  async function change(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setMessage("");
    const issue = passwordIssue(password, confirm);
    if (issue) {
      setError(issue);
      return;
    }
    setBusy(true);
    const { error } = await supabase.auth.updateUser({ password, current_password: current });
    if (error) setError(error.message);
    else {
      setMessage("Contraseña cambiada. Ahora solo es válida tu nueva contraseña.");
      setCurrent("");
      setPassword("");
      setConfirm("");
    }
    setBusy(false);
  }
  async function avatar(file: File | undefined) {
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const path = await uploadImage(file, "avatars", n.user.id);
      const { error } = await supabase
        .from("profiles")
        .update({ avatar_path: path })
        .eq("id", n.user.id);
      if (error) throw error;
      await qc.invalidateQueries({ queryKey: ["network"] });
      setMessage("Tu avatar se ha actualizado.");
    } catch (e) {
      setError(e instanceof Error ? e.message : "No se pudo subir el avatar.");
    } finally {
      setBusy(false);
    }
  }
  async function toggle(key: string) {
    const existing = prefs && typeof prefs === "object" && !Array.isArray(prefs) ? prefs : {};
    const { error } = await supabase
      .from("profiles")
      .update({ preferences: { ...existing, [key]: !pref(key) } })
      .eq("id", n.user.id);
    if (key === "presence" && pref(key))
      await supabase.from("profiles").update({ last_seen: null }).eq("id", n.user.id);
    if (error) setError(error.message);
    else await qc.invalidateQueries({ queryKey: ["network"] });
  }
  async function logout() {
    await supabase.from("profiles").update({ last_seen: null }).eq("id", n.user.id);
    await qc.cancelQueries();
    qc.clear();
    await supabase.auth.signOut({ scope: "global" });
    await navigate({ to: "/auth", replace: true });
  }
  return (
    <>
      <SectionTitle
        title="TUS REGLAS."
        description="Tu identidad. Tu privacidad. Tu forma de entrar."
      />
      {error && (
        <div role="alert" className="form-error">
          {error}
        </div>
      )}
      {message && (
        <div role="status" className="success-message">
          <Check size={15} />
          {message}
        </div>
      )}
      <div className="settings-grid">
        <form className="panel settings-card" onSubmit={save}>
          <h2>01 / TU IDENTIDAD</h2>
          <div className="avatar-setting">
            <Avatar profile={me} size="large" />
            <div>
              <b>@{me?.username}</b>
              <button
                className="text-button"
                type="button"
                onClick={() => fileRef.current?.click()}
              >
                <ImagePlus size={13} /> CAMBIAR AVATAR
              </button>
              <input
                ref={fileRef}
                type="file"
                hidden
                accept="image/png,image/jpeg,image/webp,image/gif"
                onChange={(e) => avatar(e.target.files?.[0])}
              />
            </div>
          </div>
          <label htmlFor="display-name">NOMBRE VISIBLE</label>
          <input
            id="display-name"
            value={name}
            onChange={(e) => setName(e.target.value)}
            maxLength={80}
            required
          />
          <label htmlFor="bio">BIOGRAFÍA</label>
          <textarea
            id="bio"
            value={bio}
            onChange={(e) => setBio(e.target.value)}
            maxLength={500}
            rows={3}
            placeholder="Cuéntale al círculo algo sobre ti."
          />
          <label htmlFor="custom-status">TU ESTADO</label>
          <input
            id="custom-status"
            value={status}
            onChange={(e) => setStatus(e.target.value)}
            maxLength={100}
            placeholder="¿Cómo te sientes?"
          />
          <button className="primary-button compact" disabled={busy}>
            GUARDAR MI IDENTIDAD
            <ArrowUpRight size={15} />
          </button>
        </form>
        <div>
          <form className="panel settings-card" onSubmit={change}>
            <h2>02 / SEGURIDAD Y CONTRASEÑA</h2>
            <p className="settings-description">
              <ShieldCheck size={15} /> Solo tú puedes cambiar tu forma de entrar.
            </p>
            <label htmlFor="current-password">CONTRASEÑA ACTUAL</label>
            <input
              id="current-password"
              type="password"
              autoComplete="current-password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              required
            />
            <label htmlFor="new-password">NUEVA CONTRASEÑA</label>
            <input
              id="new-password"
              type="password"
              autoComplete="new-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              minLength={8}
              maxLength={128}
              required
            />
            <label htmlFor="confirm-password">CONFIRMAR NUEVA CONTRASEÑA</label>
            <input
              id="confirm-password"
              type="password"
              autoComplete="new-password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              required
            />
            <button className="primary-button compact" disabled={busy}>
              CAMBIAR CONTRASEÑA
              <Lock size={14} />
            </button>
            <p className="settings-description">
              Las cuentas con solo usuario no permiten recuperar el acceso por correo. Guarda bien
              tu contraseña.
            </p>
          </form>
          <section className="panel settings-card preferences">
            <h2>03 / PRIVACIDAD Y PREFERENCIAS</h2>
            {[
              {
                key: "presence",
                label: "Mostrar mi estado en línea",
                detail: "Deja que el círculo sepa cuándo estás aquí.",
              },
              {
                key: "notifications",
                label: "Indicadores de notificaciones",
                detail: "Muestra la actividad sin leer en el menú.",
              },
              {
                key: "sound",
                label: "Sonidos de mensajes",
                detail: "Sonido opcional al enviar un mensaje.",
              },
            ].map((p) => (
              <label key={p.key}>
                <div>
                  <b>{p.label}</b>
                  <p>{p.detail}</p>
                </div>
                <input type="checkbox" checked={pref(p.key)} onChange={() => toggle(p.key)} />
              </label>
            ))}
            <label htmlFor="appearance">
              <div>
                <b>Apariencia</b>
                <p>Trama de color. Elige luz o sombra.</p>
              </div>
              <select
                id="appearance"
                value={
                  prefs &&
                  typeof prefs === "object" &&
                  !Array.isArray(prefs) &&
                  ["light", "dark", "contrast"].includes(String(prefs["theme"]))
                    ? String(prefs["theme"])
                    : "underground"
                }
                disabled={busy}
                onChange={async (e) => {
                  setBusy(true);
                  setMessage("");
                  const existing =
                    prefs && typeof prefs === "object" && !Array.isArray(prefs) ? prefs : {};
                  const { error } = await supabase
                    .from("profiles")
                    .update({ preferences: { ...existing, theme: e.target.value } })
                    .eq("id", n.user.id);
                  if (error) setError(error.message);
                  else {
                    await qc.invalidateQueries({ queryKey: ["network"] });
                    setMessage("Tu apariencia se ha guardado.");
                  }
                  setBusy(false);
                }}
              >
                <option value="dark">TÉRMICO OSCURO</option>
                <option value="light">TÉRMICO CLARO</option>
                <option value="contrast">ALTO CONTRASTE</option>
              </select>
            </label>
          </section>
          <section className="panel settings-card install-app-card">
            <h2>04 / HELVETICA EN TU MÓVIL</h2>
            <Smartphone size={28} />
            <p className="settings-description">
              Instálala como app para abrirla a pantalla completa, con su propio icono y sin las
              barras del navegador.
            </p>
            {installed ? (
              <p className="success-message" role="status">
                <Check size={15} /> HELVETICA ya está instalada en este dispositivo.
              </p>
            ) : (
              <button
                type="button"
                className="secondary-button compact"
                disabled={!installReady}
                onClick={async () => {
                  const result = await requestAppInstall();
                  if (result === "accepted")
                    setMessage("HELVETICA se está instalando en tu dispositivo.");
                  if (result === "unavailable")
                    setMessage(
                      "En iPhone: Compartir → Añadir a pantalla de inicio. En Android: menú del navegador → Instalar aplicación.",
                    );
                }}
              >
                <Smartphone size={15} />
                {installReady ? "INSTALAR COMO APP" : "CÓMO INSTALARLA"}
              </button>
            )}
            {!installReady && !installed && (
              <p className="settings-description">
                iPhone: Compartir → Añadir a pantalla de inicio. Android: menú ⋮ → Instalar
                aplicación o Añadir a pantalla de inicio.
              </p>
            )}
          </section>
          {n.roles.some((r) => r.role === "moderator") && (
            <section className="panel settings-card">
              <h2>MODERACIÓN / ACCESO PROTEGIDO</h2>
              <p className="settings-description">
                Solo tu cuenta de moderador puede ver los autores anónimos. Los mensajes privados
                siguen siendo exclusivos de sus participantes.
              </p>
              {n.posts.map((p) => (
                <div className="moderation-row" key={p.id}>
                  <p>{p.body}</p>
                  <b>
                    AUTOR:{" "}
                    {
                      n.profiles.find(
                        (x) => x.id === n.owners.find((o) => o.post_id === p.id)?.user_id,
                      )?.username
                    }
                  </b>
                  <button
                    className="text-button danger"
                    onClick={async () => {
                      await supabase.from("posts").update({ deleted: true }).eq("id", p.id);
                      await qc.invalidateQueries({ queryKey: ["network"] });
                    }}
                  >
                    {p.anonymous ? "ELIMINAR CONFESIÓN" : "ELIMINAR PUBLICACIÓN"}
                  </button>
                </div>
              ))}
            </section>
          )}
          <section className="panel settings-card">
            <h2>05 / SESIONES</h2>
            <p className="settings-description">
              Cierra tus sesiones en todos los dispositivos. Las sesiones activas pueden seguir
              siendo válidas hasta su próxima actualización.
            </p>
            <button className="text-button danger" onClick={logout}>
              <LogOut size={14} /> CERRAR TODAS LAS SESIONES
            </button>
          </section>
          <SpotifyCard />
        </div>
      </div>
    </>
  );
}

function SpotifyCard() {
  // El error se pinta en la propia tarjeta: arriba de la página no se veía.
  const [cardError, onError] = useState("");
  const qc = useQueryClient();
  const n = useNetwork();
  const preferences = asPreferences(n.profiles.find((p) => p.id === n.user.id)?.preferences);
  const live = preferences[SPOTIFY_LIVE_KEY] === true;
  const [busy, setBusy] = useState(false);
  const {
    data: spotify,
    isError,
    error: statusError,
    refetch,
  } = useQuery({
    queryKey: ["spotify-account"],
    queryFn: () => spotifyStatusFn(),
    retry: false,
  });

  async function connect() {
    setBusy(true);
    onError("");
    try {
      const { clientId } = await spotifyClientIdFn();
      await startSpotifyConnect(clientId);
    } catch (err) {
      onError(err instanceof Error ? err.message : "No se pudo iniciar la conexión con Spotify.");
      setBusy(false);
    }
  }

  async function setLive(value: boolean) {
    const next: typeof preferences = { ...preferences, [SPOTIFY_LIVE_KEY]: value };
    if (!value) delete next[SPOTIFY_NOW_KEY];
    const { error } = await supabase
      .from("profiles")
      .update({ preferences: next })
      .eq("id", n.user.id);
    if (error) throw new Error(error.message);
    await qc.invalidateQueries({ queryKey: ["network"] });
  }

  async function disconnect() {
    setBusy(true);
    onError("");
    try {
      await setLive(false);
      await spotifyDisconnectFn();
      await qc.invalidateQueries({ queryKey: ["spotify-account"] });
    } catch (err) {
      onError(err instanceof Error ? err.message : "No se pudo desconectar Spotify.");
    }
    setBusy(false);
  }

  return (
    <section className="panel settings-card spotify-card">
      <h2>06 / SPOTIFY</h2>
      <Music2 size={28} />
      <p className="settings-description">
        Conecta tu cuenta de Spotify para vincular tu perfil musical con la red.
      </p>
      {isError ? (
        <>
          <p className="settings-description" role="alert">
            No se pudo cargar Spotify: {statusError?.message}
          </p>
          <button type="button" className="text-button" onClick={() => refetch()}>
            Reintentar
          </button>
        </>
      ) : spotify === undefined ? (
        <p className="settings-description">Cargando estado de Spotify…</p>
      ) : spotify.connected ? (
        <>
          <div className="spotify-profile-row" role="status">
            {spotify.avatar_url ? (
              <img
                src={spotify.avatar_url}
                alt={spotify.display_name || "Spotify"}
                className="spotify-profile-avatar"
              />
            ) : (
              <span className="spotify-profile-avatar" aria-hidden="true">
                <Check size={18} />
              </span>
            )}
            <div className="spotify-profile-meta">
              <strong>{spotify.display_name || spotify.spotify_user_id}</strong>
              <span>Conectado{spotify.country ? ` · ${spotify.country}` : ""}</span>
            </div>
          </div>
          <label>
            <input
              type="checkbox"
              checked={live}
              onChange={(event) => {
                onError("");
                setLive(event.target.checked).catch((err: Error) => onError(err.message));
              }}
            />{" "}
            Mostrar al círculo lo que estoy escuchando
          </label>
          <button type="button" className="text-button danger" disabled={busy} onClick={disconnect}>
            <LogOut size={14} /> DESCONECTAR SPOTIFY
          </button>
        </>
      ) : (
        <button
          type="button"
          className="secondary-button compact"
          disabled={busy}
          onClick={connect}
        >
          <Music2 size={15} /> CONECTAR CON SPOTIFY
        </button>
      )}
      {cardError && (
        <p className="form-error" role="alert">
          {cardError}
        </p>
      )}
    </section>
  );
}
