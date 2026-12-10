import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import { memberCredential } from "./network";
export const accessNetwork = createServerFn({ method: "POST" })
  .inputValidator(
    z.object({ username: z.string().min(1).max(30), password: z.string().min(1).max(128) }),
  )
  .handler(async ({ data }) => {
    const email = memberCredential(data.username);
    const { createClient } = await import("@supabase/supabase-js");
    const url = process.env["SUPABASE_URL"];
    const key = process.env["SUPABASE_PUBLISHABLE_KEY"];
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
    if (error || !result.session)
      throw new Error("Acceso denegado. Comprueba tu usuario y contraseña.");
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
