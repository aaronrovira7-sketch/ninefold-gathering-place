import { createServerFn } from "@tanstack/react-start";
import { env as cloudflareEnv } from "cloudflare:workers";
import { z } from "zod";
import { memberCredential } from "./network";
export const accessNetwork = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({ username: z.string().min(1).max(30), password: z.string().min(1).max(128) }),
  )
  .handler(async ({ data }) => {
    const email = memberCredential(data.username);
    const { createClient } = await import("@supabase/supabase-js");
    const bindings = cloudflareEnv as unknown as Record<string, string | undefined>;
    const url = bindings["SUPABASE_URL"];
    const key = bindings["SUPABASE_PUBLISHABLE_KEY"];
    if (!url || !key) throw new Error("La red no está disponible temporalmente.");
    const client = createClient(url, key, {
      auth: { persistSession: false, autoRefreshToken: false },
      global: {
        fetch: (input, init) => {
          const h = new Headers(init?.headers);
          if (h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
          h.set("apikey", key);
          return fetch(input, { ...init, headers: h });
        },
      },
    });
    const { data: result, error } = await client.auth.signInWithPassword({
      email,
      password: data.password,
    });
    if (error || !result.session) {
      const code = (error as { code?: string; status?: number } | null)?.code ?? "";
      const status = (error as { status?: number } | null)?.status ?? 0;
      if (code === "over_request_rate_limit" || status === 429)
        throw new Error("Demasiados intentos seguidos. Espera unos minutos y vuelve a probar.");
      if (status >= 500 || code === "unexpected_failure")
        throw new Error("La red no responde ahora mismo (error del servidor). Prueba en un rato.");
      if (code === "user_banned")
        throw new Error("Esta cuenta está bloqueada. Habla con el moderador.");
      if (code === "email_not_confirmed")
        throw new Error("Cuenta sin confirmar. Habla con el moderador.");
      throw new Error("Acceso denegado. Comprueba tu usuario y contraseña.");
    }
    const { data: profile } = await client
      .from("profiles")
      .select("id")
      .eq("id", result.user.id)
      .single();
    if (!profile) throw new Error("Esta identidad no está autorizada.");
    return {
      access_token: result.session.access_token,
      refresh_token: result.session.refresh_token,
    };
  });
