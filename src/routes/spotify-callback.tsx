import { createFileRoute, redirect } from "@tanstack/react-router";
import { useEffect, useRef, useState } from "react";
import { ArrowLeft, CheckCircle2, Music2, XCircle } from "lucide-react";
import { pageHead } from "@/lib/network";
import { exchangeSpotifyCodeFn } from "@/lib/spotify.functions";
import { clearPkceSession, loadPkceSession } from "@/lib/spotify";
import { supabase } from "@/integrations/supabase/client";

type CallbackStatus = "connecting" | "success" | "error";

export const Route = createFileRoute("/spotify-callback")({
  ssr: false,
  head: () => pageHead("Spotify"),
  beforeLoad: async () => {
    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) throw redirect({ to: "/auth" });
  },
  component: SpotifyCallback,
});

function SpotifyCallback() {
  const [status, setStatus] = useState<CallbackStatus>("connecting");
  const [message, setMessage] = useState("Conectando con Spotify…");
  const ranRef = useRef(false);

  useEffect(() => {
    if (ranRef.current) return;
    ranRef.current = true;
    (async () => {
      const params = new URLSearchParams(window.location.search);
      const code = params.get("code");
      const state = params.get("state");
      const error = params.get("error");
      const session = loadPkceSession();

      clearPkceSession();
      if (error) {
        setStatus("error");
        setMessage("Spotify canceló la autorización.");
        return;
      }
      if (!code || !session || state !== session.state) {
        setStatus("error");
        setMessage("Respuesta inválida de Spotify. Vuelve a intentarlo desde Ajustes.");
        return;
      }
      try {
        await exchangeSpotifyCodeFn({
          data: {
            code,
            verifier: session.verifier,
            redirect_uri: `${window.location.origin}/spotify-callback`,
          },
        });
        setStatus("success");
        setMessage("Tu cuenta de Spotify está conectada.");
      } catch (err) {
        setStatus("error");
        setMessage(err instanceof Error ? err.message : "Error conectando con Spotify.");
      }
    })();
  }, []);

  return (
    <main className="spotify-callback-wrap">
      <section className="panel settings-card spotify-callback-card">
        <Music2 size={28} />
        <h2>
          {status === "success"
            ? "SPOTIFY CONECTADO"
            : status === "error"
              ? "ERROR DE SPOTIFY"
              : "SPOTIFY"}
        </h2>
        <p className="settings-description" role="status">
          {status === "success" ? (
            <CheckCircle2 size={15} />
          ) : status === "error" ? (
            <XCircle size={15} />
          ) : null}
          {message}
        </p>
        <button
          type="button"
          className="secondary-button compact"
          onClick={() => window.location.assign("/settings")}
        >
          <ArrowLeft size={14} /> VOLVER A AJUSTES
        </button>
      </section>
    </main>
  );
}
