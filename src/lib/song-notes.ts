import { z } from "zod";
import type { Json } from "@/integrations/supabase/types";

export const SONG_NOTE_KEY = "song_note";
export const PREVIEW_SECONDS = 30;
export const CAPTION_MAX = 60;

export const NOTE_DURATIONS = [
  { hours: 6, label: "6 H" },
  { hours: 24, label: "24 H" },
  { hours: 72, label: "3 DÍAS" },
] as const;

const appleHost = (allowed: RegExp) =>
  z
    .string()
    .url()
    .max(600)
    .refine((value) => {
      try {
        const url = new URL(value);
        return url.protocol === "https:" && allowed.test(url.hostname);
      } catch {
        return false;
      }
    });

const songNoteSchema = z.object({
  trackId: z.number().int().positive(),
  title: z.string().min(1).max(200),
  artist: z.string().min(1).max(200),
  artwork: appleHost(/(^|\.)mzstatic\.com$/),
  previewUrl: appleHost(/(^|\.)(apple\.com|mzstatic\.com)$/),
  caption: z.string().max(CAPTION_MAX).default(""),
  createdAt: z.string().datetime(),
  expiresAt: z.string().datetime(),
});

export type SongNote = z.infer<typeof songNoteSchema>;

export type SongResult = Pick<SongNote, "trackId" | "title" | "artist" | "artwork" | "previewUrl">;

function asRecord(value: Json | null | undefined): Record<string, Json | undefined> {
  return value && typeof value === "object" && !Array.isArray(value) ? value : {};
}

export function readSongNote(preferences: Json | null | undefined, now = Date.now()) {
  const parsed = songNoteSchema.safeParse(asRecord(preferences)[SONG_NOTE_KEY]);
  if (!parsed.success) return null;
  return Date.parse(parsed.data.expiresAt) > now ? parsed.data : null;
}

export function withSongNote(
  preferences: Json | null | undefined,
  note: SongNote | null,
): { [key: string]: Json | undefined } {
  const next = { ...asRecord(preferences) };
  if (note) next[SONG_NOTE_KEY] = songNoteSchema.parse(note);
  else delete next[SONG_NOTE_KEY];
  return next;
}

export function createSongNote(song: SongResult, caption: string, hours: number): SongNote {
  const created = new Date();
  return songNoteSchema.parse({
    ...song,
    caption: caption.trim().slice(0, CAPTION_MAX),
    createdAt: created.toISOString(),
    expiresAt: new Date(created.getTime() + hours * 3_600_000).toISOString(),
  });
}

export function timeLeft(expiresAt: string, now = Date.now()) {
  const minutes = Math.max(0, Math.floor((Date.parse(expiresAt) - now) / 60_000));
  if (minutes >= 1440) return `${Math.floor(minutes / 1440)} D`;
  if (minutes >= 60) return `${Math.floor(minutes / 60)} H`;
  return `${Math.max(1, minutes)} MIN`;
}

const itunesResult = z.object({
  trackId: z.number(),
  trackName: z.string(),
  artistName: z.string(),
  artworkUrl100: z.string(),
  previewUrl: z.string().optional(),
});

export async function searchSongs(term: string, signal?: AbortSignal): Promise<SongResult[]> {
  const params = new URLSearchParams({
    term,
    media: "music",
    entity: "song",
    limit: "12",
    country: "ES",
  });
  const response = await fetch(`https://itunes.apple.com/search?${params}`, {
    signal: signal ?? null,
  });
  if (!response.ok) throw new Error("No se pudo buscar en el catálogo.");
  const body = (await response.json()) as { results?: unknown[] };
  return (body.results ?? []).flatMap((raw) => {
    const item = itunesResult.safeParse(raw);
    if (!item.success || !item.data.previewUrl) return [];
    const song = {
      trackId: item.data.trackId,
      title: item.data.trackName,
      artist: item.data.artistName,
      artwork: item.data.artworkUrl100.replace("100x100bb", "600x600bb"),
      previewUrl: item.data.previewUrl,
    };
    return songNoteSchema.pick({ artwork: true, previewUrl: true }).safeParse(song).success
      ? [song]
      : [];
  });
}
