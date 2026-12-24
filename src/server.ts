import "./lib/error-capture";

import { consumeLastCapturedError } from "./lib/error-capture";
import { renderErrorPage } from "./lib/error-page";

type ServerEntry = {
  fetch: (request: Request, env: unknown, ctx: unknown) => Promise<Response> | Response;
};

let serverEntryPromise: Promise<ServerEntry> | undefined;

async function getServerEntry(): Promise<ServerEntry> {
  if (!serverEntryPromise) {
    serverEntryPromise = import("@tanstack/react-start/server-entry").then(
      (m) => (m.default ?? m) as ServerEntry,
    );
  }
  return serverEntryPromise;
}

// h3 swallows in-handler throws into a normal 500 Response with body
// {"unhandled":true,"message":"HTTPError"} — try/catch alone never fires for those.
async function normalizeCatastrophicSsrResponse(response: Response): Promise<Response> {
  if (response.status < 500) return response;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return response;

  const body = await response.clone().text();
  if (!isH3SwallowedErrorBody(body)) return response;

  console.error(consumeLastCapturedError() ?? new Error(`h3 swallowed SSR error: ${body}`));
  return new Response(renderErrorPage(), {
    status: 500,
    headers: { "content-type": "text/html; charset=utf-8" },
  });
}

function isH3SwallowedErrorBody(body: string): boolean {
  try {
    const payload = JSON.parse(body) as { unhandled?: unknown; message?: unknown };
    return payload.unhandled === true && payload.message === "HTTPError";
  } catch {
    return false;
  }
}

// Temporary full-site maintenance window. Uses an absolute Madrid timestamp so it
// automatically expires at 22:00 Europe/Madrid without a follow-up deployment.
const MAINTENANCE_END = Date.parse("2026-12-22T22:00:00+01:00");

function renderMaintenancePage(): string {
  return `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="theme-color" content="#090909" />
  <meta name="robots" content="noindex,nofollow" />
  <title>HELVETICA — Pausa técnica</title>
  <style>
    * { box-sizing: border-box; }
    html, body { min-height: 100%; margin: 0; }
    body {
      display: grid; place-items: center; padding: 28px;
      background: #090909; color: #f5f5f5;
      font-family: Inter, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif;
    }
    main { width: min(100%, 560px); }
    .top { display:flex; justify-content:space-between; gap:16px; padding-bottom:18px; border-bottom:1px solid #444; }
    .brand { font-size:14px; font-weight:900; letter-spacing:.16em; }
    .status { color:#aaa; font:10px/1.4 ui-monospace,monospace; letter-spacing:.12em; }
    .mark { display:block; border:0; padding:0; background:transparent; color:inherit; cursor:pointer; margin: clamp(54px, 13vh, 110px) 0 24px; font-size:clamp(64px,18vw,112px); font-weight:950; line-height:.78; letter-spacing:-.11em; }
    .gate { margin-top:26px; padding:20px; border:1px solid #444; border-radius:16px; background:#151515; }
    .gate[hidden] { display:none; }
    .gate form { display:grid; gap:12px; }
    .gate label { color:#aaa; font:10px ui-monospace,monospace; letter-spacing:.12em; }
    .gate input { width:100%; min-width:0; padding:13px; border:1px solid #555; border-radius:9px; background:#090909; color:#fff; font:inherit; font-size:16px; }
    .gate button { padding:13px; border:0; border-radius:9px; background:#f5f5f5; color:#090909; font-weight:800; }
    .gate p { margin:0; color:#ffb4b4; font-size:12px; }
    .eyebrow { color:#aaa; font:11px/1.4 ui-monospace,monospace; letter-spacing:.16em; }
    h1 { margin:16px 0 12px; font-size:clamp(28px,7vw,42px); line-height:.98; letter-spacing:-.06em; }
    p { max-width:410px; color:#aaa; font-size:15px; line-height:1.6; }
    .return { display:inline-flex; margin-top:28px; padding:14px 0; border-top:1px solid #555; border-bottom:1px solid #555; font:12px ui-monospace,monospace; letter-spacing:.12em; }
    footer { margin-top:clamp(64px,14vh,120px); padding-top:16px; border-top:1px solid #333; color:#777; font:10px ui-monospace,monospace; letter-spacing:.1em; }
  </style>
</head>
<body>
  <main>
    <div class="top"><span class="brand">HELVETICA®</span><span class="status">SERVICIO INTERRUMPIDO</span></div>
    <button class="mark" id="secret-logo" type="button" aria-label="HELVETICA">H.</button>
    <div class="eyebrow">AVISO · PAUSA TÉCNICA</div>
    <h1>Estamos resolviendo una incidencia.</h1>
    <p>El acceso a HELVETICA está temporalmente desactivado mientras solucionamos un problema técnico. No necesitas hacer nada.</p>
    <div class="return">VOLVEMOS A LAS 22:00 · 22 DIC</div>
    <div class="gate" id="preview-gate" hidden>
      <form id="preview-form">
        <label for="preview-key">ACCESO DE PREVISUALIZACIÓN</label>
        <input id="preview-key" type="password" autocomplete="off" placeholder="Introduce la clave" />
        <button type="submit">ENTRAR</button>
        <p id="preview-error" role="alert" aria-live="polite"></p>
      </form>
    </div>
    <footer>HELVETICA® — GRACIAS POR LA PACIENCIA</footer>
  </main>
  <script>
    (function () {
      var logo = document.getElementById("secret-logo");
      var gate = document.getElementById("preview-gate");
      var form = document.getElementById("preview-form");
      var input = document.getElementById("preview-key");
      var error = document.getElementById("preview-error");
      var taps = 0;
      var reset;
      logo.addEventListener("click", function () {
        taps += 1;
        clearTimeout(reset);
        reset = setTimeout(function () { taps = 0; }, 2500);
        if (taps >= 17) {
          taps = 0;
          gate.hidden = false;
          input.focus();
        }
      });
      form.addEventListener("submit", function (event) {
        event.preventDefault();
        if (input.value.trim().toLowerCase() !== "helvet") {
          error.textContent = "Clave incorrecta. Inténtalo de nuevo.";
          input.select();
          return;
        }
        var seconds = Math.max(1, Math.floor((Date.parse("2026-12-22T22:00:00+01:00") - Date.now()) / 1000));
        document.cookie = "helvetica-preview=1; Max-Age=" + seconds + "; Path=/; SameSite=Lax; Secure";
        window.location.reload();
      });
    })();
  </script>
</body>
</html>`;
}

function maintenanceResponse(request: Request, now = Date.now()): Response | null {
  if (now >= MAINTENANCE_END) return null;
  var cookie = request.headers.get("cookie") || "";
  if (cookie.split(";").some((part) => part.trim() === "helvetica-preview=1")) return null;
  return new Response(renderMaintenancePage(), {
    status: 503,
    headers: {
      "content-type": "text/html; charset=utf-8",
      "cache-control": "no-store, no-cache, must-revalidate",
      "retry-after": String(Math.max(1, Math.ceil((MAINTENANCE_END - now) / 1000))),
      "x-robots-tag": "noindex, nofollow",
    },
  });
}

// Hosting compresses every response at the edge. Never compress a body (gzip, brotli,
// CompressionStream) or set content-encoding here or in a server route: the body gets encoded
// twice and renders garbled.
export default {
  async fetch(request: Request, env: unknown, ctx: unknown) {
    // Cloudflare exposes dashboard variables on the Worker env object.
    // Copy string bindings into process.env for server functions that read process.env.
    const bindings = env && typeof env === "object" ? (env as Record<string, unknown>) : {};
    const runtimeProcess = (globalThis as typeof globalThis & {
      process?: { env?: Record<string, string | undefined> };
    }).process;
    if (runtimeProcess?.env) {
      for (const [name, value] of Object.entries(bindings)) {
        if (typeof value === "string") runtimeProcess.env[name] = value;
      }
    }

    const maintenance = maintenanceResponse(request);
    if (maintenance) return maintenance;
    try {
      const handler = await getServerEntry();
      const response = await handler.fetch(request, env, ctx);
      return await normalizeCatastrophicSsrResponse(response);
    } catch (error) {
      console.error(error);
      return new Response(renderErrorPage(), {
        status: 500,
        headers: { "content-type": "text/html; charset=utf-8" },
      });
    }
  },
};
