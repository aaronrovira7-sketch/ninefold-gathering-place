import { useEffect, useState } from "react";
import { Link } from "@tanstack/react-router";
import { Music2 } from "lucide-react";
import { spotifyNowFn } from "@/lib/spotify.functions";
import { NOW_POLL_MS, readNowPlaying } from "@/lib/spotify-now";
import { useNetwork } from "./shell";

/** Publica lo que escuchas mientras la web está abierta y visible. */
export function useSpotifyPublisher(enabled: boolean) {
  useEffect(() => {
    if (!enabled) return;
    let timer: number | undefined;
    let stopped = false;
    let running = false;
    const tick = async () => {
      window.clearTimeout(timer);
      if (running || stopped) return;
      running = true;
      let wait = NOW_POLL_MS;
      if (document.visibilityState === "visible") {
        try {
          const result = await spotifyNowFn();
          if (result.retryAfter) wait = Math.max(wait, result.retryAfter * 1000);
        } catch {
          wait = NOW_POLL_MS * 4;
        }
      }
      running = false;
      if (!stopped) timer = window.setTimeout(tick, wait);
    };
    void tick();
    document.addEventListener("visibilitychange", tick);
    return () => {
      stopped = true;
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [enabled]);
}

export function SpotifyNow() {
  const network = useNetwork();
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = window.setInterval(() => setNow(Date.now()), 30_000);
    return () => window.clearInterval(id);
  }, []);

  const listening = network.profiles.flatMap((profile) => {
    // Un dato recién llegado puede ser posterior al último tic del reloj.
    const song = readNowPlaying(profile.preferences, Math.max(now, Date.now()));
    return song ? [{ profile, song }] : [];
  });

  return (
    <section className="panel spotify-now" aria-labelledby="spotify-now-title">
      <header className="home-module-heading">
        <div>
          <span>SPOTIFY · EN DIRECTO</span>
          <h2 id="spotify-now-title">Escuchando ahora</h2>
        </div>
        <Link to="/settings" className="song-add-link">
          CONECTAR SPOTIFY
        </Link>
      </header>
      {listening.length ? (
        <ul>
          {listening.map(({ profile, song }) => (
            <li key={profile.id}>
              <a href={song.url} target="_blank" rel="noreferrer">
                {song.artwork ? <img src={song.artwork} alt="" /> : <Music2 size={28} />}
                <span>
                  <strong>{song.title}</strong>
                  <span>{song.artist}</span>
                  <small>
                    {profile.id === network.user.id ? "Tú" : profile.username} · Abrir en Spotify
                  </small>
                </span>
              </a>
            </li>
          ))}
        </ul>
      ) : (
        <p className="spotify-now-empty">Ahora mismo no suena nada.</p>
      )}
    </section>
  );
}
