import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { isSongResult, type SongResult } from "./song-notes";

const RESULT_LIMIT = 24;

const deezerTrack = z.object({
  id: z.number(),
  title: z.string(),
  preview: z.string().optional().nullable(),
  explicit_lyrics: z.boolean().optional(),
  artist: z.object({ name: z.string() }),
  album: z.object({
    cover_xl: z.string().optional().nullable(),
    cover_big: z.string().optional().nullable(),
  }),
});

const itunesTrack = z.object({
  trackId: z.number(),
  trackName: z.string(),
  artistName: z.string(),
  artworkUrl100: z.string(),
  previewUrl: z.string().optional(),
  trackExplicitness: z.string().optional(),
});

async function getJson(url: string): Promise<unknown> {
  const response = await fetch(url, {
    headers: { accept: "application/json" },
    signal: AbortSignal.timeout(6000),
  });
  if (!response.ok) throw new Error(`Catalog responded ${response.status}`);
  return response.json();
}

async function searchDeezer(term: string): Promise<SongResult[]> {
  const params = new URLSearchParams({ q: term, limit: "20" });
  const body = (await getJson(`https://api.deezer.com/search?${params}`)) as { data?: unknown[] };
  return (body.data ?? []).flatMap((raw) => {
    const item = deezerTrack.safeParse(raw);
    if (!item.success || !item.data.preview) return [];
    const song: SongResult = {
      source: "deezer",
      trackId: item.data.id,
      title: item.data.title,
      artist: item.data.artist.name,
      artwork: item.data.album.cover_xl ?? item.data.album.cover_big ?? "",
      previewUrl: item.data.preview,
      explicit: item.data.explicit_lyrics ?? false,
    };
    return isSongResult(song) ? [song] : [];
  });
}

async function searchItunes(term: string): Promise<SongResult[]> {
  const params = new URLSearchParams({
    term,
    media: "music",
    entity: "song",
    limit: "20",
    country: "ES",
    explicit: "Yes",
  });
  const body = (await getJson(`https://itunes.apple.com/search?${params}`)) as {
    results?: unknown[];
  };
  return (body.results ?? []).flatMap((raw) => {
    const item = itunesTrack.safeParse(raw);
    if (!item.success || !item.data.previewUrl) return [];
    const song: SongResult = {
      source: "itunes",
      trackId: item.data.trackId,
      title: item.data.trackName,
      artist: item.data.artistName,
      artwork: item.data.artworkUrl100.replace("100x100bb", "600x600bb"),
      previewUrl: item.data.previewUrl,
      explicit: item.data.trackExplicitness === "explicit",
    };
    return isSongResult(song) ? [song] : [];
  });
}

const normalize = (value: string) =>
  value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\(.*?\)|\[.*?\]|feat\..*$/g, "")
    .replace(/[^a-z0-9]/g, "");

export const searchSongsFn = createServerFn({ method: "GET" })
  .inputValidator(z.object({ term: z.string().trim().min(2).max(100) }))
  .handler(async ({ data }) => {
    const [deezer, itunes] = await Promise.allSettled([
      searchDeezer(data.term),
      searchItunes(data.term),
    ]);
    if (deezer.status === "rejected" && itunes.status === "rejected") {
      throw new Error("No se pudo conectar con el catálogo.");
    }
    const lists = [
      deezer.status === "fulfilled" ? deezer.value : [],
      itunes.status === "fulfilled" ? itunes.value : [],
    ];
    const seen = new Set<string>();
    const merged: SongResult[] = [];
    const longest = Math.max(...lists.map((list) => list.length));
    for (let i = 0; i < longest && merged.length < RESULT_LIMIT; i++) {
      for (const list of lists) {
        const song = list[i];
        if (!song) continue;
        const key = `${normalize(song.title)}|${normalize(song.artist)}|${song.explicit}`;
        if (seen.has(key)) continue;
        seen.add(key);
        merged.push(song);
      }
    }
    return merged;
  });

export const freshDeezerPreviewFn = createServerFn({ method: "GET" })
  .inputValidator(z.object({ trackId: z.number().int().positive() }))
  .handler(async ({ data }) => {
    const body = deezerTrack
      .pick({ preview: true })
      .safeParse(await getJson(`https://api.deezer.com/track/${data.trackId}`));
    return body.success ? (body.data.preview ?? null) : null;
  });
