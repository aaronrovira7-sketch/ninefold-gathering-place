import { describe, expect, it } from "vitest";
import { buildSpotifyAuthorizeUrl, SPOTIFY_SCOPES, randomState } from "@/lib/spotify";

describe("buildSpotifyAuthorizeUrl", () => {
  it("builds a PKCE authorize URL with S256 and the required params", () => {
    const url = new URL(
      buildSpotifyAuthorizeUrl({
        clientId: "client-123",
        redirectUri: "https://example.com/spotify-callback",
        challenge: "abc-challenge",
        state: "state-xyz",
      }),
    );
    expect(url.origin + url.pathname).toBe("https://accounts.spotify.com/authorize");
    expect(url.searchParams.get("client_id")).toBe("client-123");
    expect(url.searchParams.get("response_type")).toBe("code");
    expect(url.searchParams.get("redirect_uri")).toBe("https://example.com/spotify-callback");
    expect(url.searchParams.get("code_challenge_method")).toBe("S256");
    expect(url.searchParams.get("code_challenge")).toBe("abc-challenge");
    expect(url.searchParams.get("state")).toBe("state-xyz");
    expect(url.searchParams.get("scope")).toBe(SPOTIFY_SCOPES.join(" "));
  });

  it("only requests read-only scopes", () => {
    expect(SPOTIFY_SCOPES.every((scope) => scope.startsWith("user-read"))).toBe(true);
  });

  it("generates distinct URL-safe states", () => {
    const states = new Set(Array.from({ length: 20 }, () => randomState()));
    expect(states.size).toBe(20);
    for (const state of states) expect(state).toMatch(/^[A-Za-z0-9_-]+$/);
  });
});
