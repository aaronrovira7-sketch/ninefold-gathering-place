import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";

const SPOTIFY_TOKEN_URL = "https://accounts.spotify.com/api/token";
const SPOTIFY_ME_URL = "https://api.spotify.com/v1/me";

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
    return { ok: true } as const;
  });
