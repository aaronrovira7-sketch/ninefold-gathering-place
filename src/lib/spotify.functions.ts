import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import {
  asPreferences,
  SPOTIFY_LIVE_KEY,
  SPOTIFY_NOW_KEY,
  toNowPlaying,
  type NowPlaying,
} from "./spotify-now";

const SPOTIFY_TOKEN_URL = "https://accounts.spotify.com/api/token";
const SPOTIFY_ME_URL = "https://api.spotify.com/v1/me";
const SPOTIFY_PLAYING_URL = "https://api.spotify.com/v1/me/player/currently-playing";

// Evita renovar el token en cada consulta. Vive lo que viva la instancia del servidor.
const accessTokens = new Map<string, { token: string; expiresAt: number }>();

const spotifyProfileSchema = z.object({
  connected: z.boolean(),
  spotify_user_id: z.string().nullable(),
  display_name: z.string().nullable(),
  avatar_url: z.string().nullable(),
  country: z.string().nullable(),
});

export type SpotifyProfile = z.infer<typeof spotifyProfileSchema>;

interface SpotifyTokenResponse {
  access_token: string;
  token_type: string;
  expires_in: number;
  refresh_token?: string;
}

async function exchangeCode(
  code: string,
  verifier: string,
  redirectUri: string,
): Promise<SpotifyTokenResponse> {
  const clientId = process.env["SPOTIFY_CLIENT_ID"];
  if (!clientId) throw new Error("Falta la variable de entorno SPOTIFY_CLIENT_ID.");
  const response = await fetch(SPOTIFY_TOKEN_URL, {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: new URLSearchParams({
      grant_type: "authorization_code",
      code,
      redirect_uri: redirectUri,
      client_id: clientId,
      code_verifier: verifier,
    }),
  });
  if (!response.ok) {
    const body = (await response.json().catch(() => null)) as {
      error?: string;
      error_description?: string;
    } | null;
    const reason = body?.error_description ?? body?.error ?? `HTTP ${response.status}`;
    throw new Error(`Spotify rechazó la autorización: ${reason}`);
  }
  return (await response.json()) as SpotifyTokenResponse;
}

interface SpotifyMeResponse {
  id: string;
  display_name: string | null;
  // Spotify dejó de enviar `country` a las apps en modo desarrollo.
  country?: string | null;
  images?: { url: string; width: number | null; height: number | null }[];
}

export const exchangeSpotifyCodeFn = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({
      code: z.string().min(1).max(500),
      verifier: z.string().min(43).max(200),
      redirect_uri: z.string().url().max(500),
    }),
  )
  .middleware([requireSupabaseAuth])
  .handler(async ({ data, context }) => {
    const token = await exchangeCode(data.code, data.verifier, data.redirect_uri);
    const meResponse = await fetch(SPOTIFY_ME_URL, {
      headers: { Authorization: `Bearer ${token.access_token}` },
    });
    if (meResponse.status === 403) {
      throw new Error(
        "Spotify ha bloqueado esta cuenta: hay que añadirla en User Management de la app de Spotify (máximo 5) y el dueño de la app necesita Premium.",
      );
    }
    if (!meResponse.ok) {
      throw new Error(`No se pudo obtener el perfil de Spotify (HTTP ${meResponse.status}).`);
    }
    const me = (await meResponse.json()) as SpotifyMeResponse;
    const avatarUrl =
      [...(me.images ?? [])].sort((a, b) => (b.width ?? 0) - (a.width ?? 0))[0]?.url ?? null;

    // Spotify may not return a new refresh token if the account was already authorized:
    // keep the previously stored one in that case.
    let refreshToken = token.refresh_token ?? "";
    if (!refreshToken) {
      const { data: existing } = await context.supabase
        .from("spotify_accounts")
        .select("refresh_token")
        .eq("user_id", context.userId)
        .maybeSingle();
      refreshToken = existing?.refresh_token ?? "";
    }
    if (!refreshToken) throw new Error("Spotify no devolvió un refresh token.");

    const { error } = await context.supabase.from("spotify_accounts").upsert(
      {
        user_id: context.userId,
        spotify_user_id: me.id,
        display_name: me.display_name,
        avatar_url: avatarUrl,
        country: me.country ?? null,
        refresh_token: refreshToken,
        updated_at: new Date().toISOString(),
      },
      { onConflict: "user_id" },
    );
    if (error) throw new Error(error.message);
    accessTokens.delete(context.userId);
    return { ok: true } as const;
  });

// El Client ID es público (viaja en la URL de autorización). Servirlo desde aquí
// permite configurar una sola variable en vez de dos.
export const spotifyClientIdFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async () => ({ clientId: process.env["SPOTIFY_CLIENT_ID"] ?? "" }));

export const spotifyStatusFn = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase
      .from("spotify_accounts")
      .select("spotify_user_id, display_name, avatar_url, country")
      .eq("user_id", context.userId)
      .maybeSingle();
    if (error) throw new Error(error.message);
    return spotifyProfileSchema.parse({
      connected: Boolean(data),
      spotify_user_id: data?.spotify_user_id ?? null,
      display_name: data?.display_name ?? null,
      avatar_url: data?.avatar_url ?? null,
      country: data?.country ?? null,
    });
  });

export const spotifyDisconnectFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { error } = await context.supabase
      .from("spotify_accounts")
      .delete()
      .eq("user_id", context.userId);
    if (error) throw new Error(error.message);
    accessTokens.delete(context.userId);
    return { ok: true } as const;
  });

export const spotifyNowFn = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { supabase, userId } = context;

    let access = accessTokens.get(userId);
    if (!access || access.expiresAt < Date.now()) {
      const { data: account, error } = await supabase
        .from("spotify_accounts")
        .select("refresh_token")
        .eq("user_id", userId)
        .maybeSingle();
      if (error) throw new Error(error.message);
      if (!account) return { retryAfter: 600 };

      const response = await fetch(SPOTIFY_TOKEN_URL, {
        method: "POST",
        headers: { "Content-Type": "application/x-www-form-urlencoded" },
        body: new URLSearchParams({
          grant_type: "refresh_token",
          refresh_token: account.refresh_token,
          client_id: process.env["SPOTIFY_CLIENT_ID"] ?? "",
        }),
      });
      if (!response.ok) throw new Error("La sesión de Spotify ha caducado. Vuelve a conectar.");
      const token = (await response.json()) as SpotifyTokenResponse;
      access = {
        token: token.access_token,
        expiresAt: Date.now() + (token.expires_in - 60) * 1000,
      };
      accessTokens.set(userId, access);

      // Con PKCE Spotify puede rotar el refresh token: si no se guarda, la conexión muere.
      if (token.refresh_token) {
        const { error: saveError } = await supabase
          .from("spotify_accounts")
          .update({ refresh_token: token.refresh_token, updated_at: new Date().toISOString() })
          .eq("user_id", userId);
        if (saveError) throw new Error(saveError.message);
      }
    }

    const response = await fetch(SPOTIFY_PLAYING_URL, {
      headers: { Authorization: `Bearer ${access.token}` },
    });
    if (response.status === 429) {
      return { retryAfter: Number(response.headers.get("retry-after")) || 300 };
    }
    if (response.status === 401) accessTokens.delete(userId);
    // 204 significa que no suena nada.
    if (!response.ok) throw new Error(`Spotify respondió HTTP ${response.status}`);
    const song: NowPlaying | null =
      response.status === 204 ? null : toNowPlaying(await response.json());

    // Se relee justo antes de escribir para no pisar otras preferencias.
    const { data: profile, error } = await supabase
      .from("profiles")
      .select("preferences")
      .eq("id", userId)
      .single();
    if (error) throw new Error(error.message);
    const preferences = asPreferences(profile.preferences);
    if (preferences[SPOTIFY_LIVE_KEY] !== true) return { retryAfter: 0 };
    if (!song && !preferences[SPOTIFY_NOW_KEY]) return { retryAfter: 0 };
    const next = { ...preferences };
    if (song) next[SPOTIFY_NOW_KEY] = song;
    else delete next[SPOTIFY_NOW_KEY];
    const { error: saveError } = await supabase
      .from("profiles")
      .update({ preferences: next })
      .eq("id", userId);
    if (saveError) throw new Error(saveError.message);
    return { retryAfter: 0 };
  });
