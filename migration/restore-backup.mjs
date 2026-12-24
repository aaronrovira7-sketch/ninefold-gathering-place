// Carga una copia (helvetica-datos-*.json y zips de archivos) en un Supabase NUEVO.
// Requisitos: haber ejecutado migration/schema.sql en el proyecto nuevo (NO create-members.sql).
// Uso:
//   npm i && SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... TEMP_PASSWORD='helvetica2026' node migration/restore-backup.mjs helvetica-datos-AAAA-MM-DD.json [carpeta-con-archivos]
// "carpeta-con-archivos" = los zips descomprimidos (contiene wall/, avatars/, ...). Opcional.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";
import { createClient } from "@supabase/supabase-js";
const [file, mediaDir] = process.argv.slice(2);
const url = process.env.SUPABASE_URL, key = process.env.SUPABASE_SERVICE_ROLE_KEY, pass = process.env.TEMP_PASSWORD;
if (!file || !url || !key || !pass) throw new Error("Faltan argumentos o variables (ver cabecera del script)");
const sb = createClient(url, key, { auth: { persistSession: false } });
const { tables } = JSON.parse(readFileSync(file, "utf8"));
// 1) cuentas con el MISMO id (todo lo demás se enlaza a ese id)
for (const p of tables.profiles ?? []) {
  const { error } = await sb.auth.admin.createUser({ id: p.id, email: `${p.username}@helvetica.local`, password: pass, email_confirm: true, user_metadata: { must_change_password: true } });
  console.log("cuenta", p.username, error ? error.message : "ok");
}
// 2) perfiles (el trigger ya creó filas básicas: las sobrescribimos con las reales)
for (const p of tables.profiles ?? []) await sb.from("profiles").upsert(p);
// 3) el resto de tablas, en bloques, en el orden de la copia (padres antes que hijos)
for (const [name, rows] of Object.entries(tables)) {
  if (name === "profiles" || !rows.length) continue;
  for (let i = 0; i < rows.length; i += 200) {
    const { error } = await sb.from(name).upsert(rows.slice(i, i + 200));
    if (error) console.log(name, "ERROR", error.message);
  }
  console.log(name, rows.length);
}
// 4) fotos y audios
if (mediaDir) {
  const walk = (d) => readdirSync(d).flatMap((f) => (statSync(join(d, f)).isDirectory() ? walk(join(d, f)) : [join(d, f)]));
  for (const f of walk(mediaDir)) {
    const path = f.slice(mediaDir.length).replace(/^[/\\]/, "").replaceAll("\\", "/");
    const { error } = await sb.storage.from("network-media").upload(path, readFileSync(f), { upsert: true });
    if (error) console.log("archivo", path, error.message);
  }
  console.log("archivos subidos");
}
