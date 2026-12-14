const SPOTIFY_AUTHORIZE_URL = "https://accounts.spotify.com/authorize";

export const SPOTIFY_SCOPES = [
  "user-read-private",
  "user-read-email",
  "user-read-currently-playing",
] as const;

export const SPOTIFY_VERIFIER_KEY = "spotify-pkce-verifier";
export const SPOTIFY_STATE_KEY = "spotify-pkce-state";

function base64UrlEncode(bytes: Uint8Array): string {
  let binary = "";
  for (const byte of bytes) binary += String.fromCharCode(byte);
  return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

export async function createPkcePair(): Promise<{ verifier: string; challenge: string }> {
  const random = new Uint8Array(32);
  crypto.getRandomValues(random);
  const verifier = base64UrlEncode(random);
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(verifier));
  const challenge = base64UrlEncode(new Uint8Array(digest));
  return { verifier, challenge };
}

export function randomState(): string {
  const random = new Uint8Array(16);
  crypto.getRandomValues(random);
  return base64UrlEncode(random);
}

export function savePkceSession(verifier: string, state: string): void {
  sessionStorage.setItem(SPOTIFY_VERIFIER_KEY, verifier);
  sessionStorage.setItem(SPOTIFY_STATE_KEY, state);
}

export function loadPkceSession(): { verifier: string; state: string } | null {
  const verifier = sessionStorage.getItem(SPOTIFY_VERIFIER_KEY);
  const state = sessionStorage.getItem(SPOTIFY_STATE_KEY);
  if (!verifier || !state) return null;
  return { verifier, state };
}

export function clearPkceSession(): void {
  sessionStorage.removeItem(SPOTIFY_VERIFIER_KEY);
  sessionStorage.removeItem(SPOTIFY_STATE_KEY);
}

export function buildSpotifyAuthorizeUrl(options: {
  clientId: string;
  redirectUri: string;
  challenge: string;
  state: string;
}): string {
  const params = new URLSearchParams({
    client_id: options.clientId,
    response_type: "code",
    redirect_uri: options.redirectUri,
    code_challenge_method: "S256",
    code_challenge: options.challenge,
    state: options.state,
    scope: SPOTIFY_SCOPES.join(" "),
  });
  return `${SPOTIFY_AUTHORIZE_URL}?${params.toString()}`;
}

export async function startSpotifyConnect(clientId: string): Promise<void> {
  if (!clientId) {
    throw new Error("Spotify no está configurado (falta SPOTIFY_CLIENT_ID).");
  }
  // Spotify no se deja cargar dentro de un iframe (p. ej. la vista previa de Lovable).
  if (window.self !== window.top) {
    throw new Error("Abre la web en su propia pestaña para conectar Spotify.");
  }
  const { verifier, challenge } = await createPkcePair();
  const state = randomState();
  savePkceSession(verifier, state);
  window.location.assign(
    buildSpotifyAuthorizeUrl({
      clientId,
      redirectUri: `${window.location.origin}/spotify-callback`,
      challenge,
      state,
    }),
  );
}
