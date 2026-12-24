// Crea las 9 cuentas de HELVETICA en un Supabase nuevo y deja a aaron como moderador.
// Uso (en tu ordenador, NUNCA subas la service key a git):
//   SUPABASE_URL=https://xxxx.supabase.co SUPABASE_SERVICE_ROLE_KEY=... TEMP_PASSWORD='algo-largo' node migration/create-members.mjs
import { createClient } from "@supabase/supabase-js";
const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY, pass = process.env.TEMP_PASSWORD;
if (!url || !key || !pass || pass.length < 10) throw new Error("Faltan SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY o TEMP_PASSWORD (mín. 10 caracteres)");
const sb = createClient(url, key, { auth: { persistSession: false } });
const MEMBERS = ["sara","andrea","angie","aaron","angeles","ricely","nirvana","sami","isa"];
for (const name of MEMBERS) {
  const { error } = await sb.auth.admin.createUser({ email: `${name}@helvetica.local`, password: pass, email_confirm: true });
  console.log(name, error ? `ERROR: ${error.message}` : "ok");
}
const { data: p } = await sb.from("profiles").select("id").eq("username", "aaron").single();
if (p) {
  const { error } = await sb.from("user_roles").insert({ user_id: p.id, role: "moderator" });
  console.log("aaron moderador:", error ? error.message : "ok");
}
