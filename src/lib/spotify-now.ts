import { z } from "zod";
import type { Json } from "@/integrations/supabase/types";

export const SPOTIFY_LIVE_KEY = "spotify_live";
export const SPOTIFY_NOW_KEY = "spotify_now";
export const NOW_POLL_MS = 45_000;
/** Pasado este tiempo sin refrescar, se da por parado. */
export const NOW_TTL_MS = 3 * 60_000;

const nowSchema = z.object({
  title: z.string().min(1).max(200),
  artist: z.string().max(200),
  artwork: z.string().url().startsWith("https://i.scdn.co/").nullable(),
  url: z.string().url().startsWith("https://open.spotify.com/"),
  at: z.string().datetime(),
});

export type NowPlaying = z.infer<typeof nowSchema>;

const playingSchema = z.object({
  is_playing: z.literal(true),
  item: z.object({
    type: z.literal("track"),
    name: z.string(),
    artists: z.array(z.object({ name: z.string() })),
    album: z.object({ images: z.array(z.object({ url: z.string() })) }),
    external_urls: z.object({ spotify: z.string() }),
  }),
});

/** Convierte la respuesta de Spotify; pausa, podcasts y anuncios devuelven null. */
export function toNowPlaying(body: unknown, at = new Date()): NowPlaying | null {
  const playing = playingSchema.safeParse(body);
  if (!playing.success) return null;
  const { item } = playing.data;
  const song = nowSchema.safeParse({
    title: item.name.slice(0, 200),
    artist: item.artists
      .map((artist) => artist.name)
      .join(", ")
      .slice(0, 200),
    artwork: item.album.images[0]?.url ?? null,
    url: item.external_urls.spotify,
    at: at.toISOString(),
  });
  return song.success ? song.data : null;
}

export function asPreferences(value: Json | null | undefined): Record<string, Json | undefined> {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

export function readNowPlaying(preferences: Json | null | undefined, now = Date.now()) {
  const record = asPreferences(preferences);
  if (record[SPOTIFY_LIVE_KEY] !== true) return null;
  const parsed = nowSchema.safeParse(record[SPOTIFY_NOW_KEY]);
  if (!parsed.success || now - Date.parse(parsed.data.at) > NOW_TTL_MS) return null;
  return parsed.data;
}
