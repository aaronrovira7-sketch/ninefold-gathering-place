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

const songResultSchema = z.object({
  source: z.enum(["itunes", "deezer"]).default("itunes"),
  trackId: z.number().int().positive(),
  title: z.string().min(1).max(200),
  artist: z.string().min(1).max(200),
  artwork: appleHost(/(^|\.)(mzstatic\.com|dzcdn\.net)$/),
  previewUrl: appleHost(/(^|\.)(apple\.com|mzstatic\.com|dzcdn\.net)$/),
  explicit: z.boolean().default(false),
});

const songNoteSchema = songResultSchema.extend({
  caption: z.string().max(CAPTION_MAX).default(""),
  createdAt: z.string().datetime(),
  expiresAt: z.string().datetime(),
});

export type SongNote = z.infer<typeof songNoteSchema>;

export type SongResult = z.infer<typeof songResultSchema>;

export function isSongResult(value: unknown): value is SongResult {
  return songResultSchema.safeParse(value).success;
}

export const songKey = (song: Pick<SongResult, "source" | "trackId">) =>
  `${song.source}-${song.trackId}`;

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

export function thumbnail(song: Pick<SongResult, "source" | "artwork">) {
  return song.source === "itunes"
    ? song.artwork.replace("600x600bb", "100x100bb")
    : song.artwork.replace(/\/\d+x\d+-/, "/120x120-");
}
