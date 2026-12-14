import { describe, expect, it } from "vitest";
import { NOW_TTL_MS, readNowPlaying, toNowPlaying } from "@/lib/spotify-now";

const body = {
  is_playing: true,
  item: {
    type: "track",
    name: "Tema",
    artists: [{ name: "A" }, { name: "B" }],
    album: { images: [{ url: "https://i.scdn.co/image/abc" }] },
    external_urls: { spotify: "https://open.spotify.com/track/abc" },
  },
};

describe("spotify now playing", () => {
  it("maps a playing track and ignores pauses and podcasts", () => {
    expect(toNowPlaying(body)?.artist).toBe("A, B");
    expect(toNowPlaying({ ...body, is_playing: false })).toBeNull();
    expect(toNowPlaying({ ...body, item: { ...body.item, type: "episode" } })).toBeNull();
  });

  it("only shows fresh entries from members who opted in", () => {
    const at = new Date();
    const spotify_now = toNowPlaying(body, at)!;
    const prefs = { spotify_live: true, spotify_now };
    expect(readNowPlaying(prefs, at.getTime())?.title).toBe("Tema");
    expect(readNowPlaying(prefs, at.getTime() + NOW_TTL_MS + 1)).toBeNull();
    expect(readNowPlaying({ ...prefs, spotify_live: false }, at.getTime())).toBeNull();
  });
});
