# Sacar HELVETICA de Lovable (Supabase propio + Cloudflare, gratis)

Sirve si Lovable sigue pausado. OJO: los datos viejos (posts, dumps, fotos) están en la base pausada.
Esto monta una red NUEVA y vacía con las mismas cuentas. Si reactivas Lovable aunque sea una vez, exporta antes los datos.

## 1. Supabase
1. supabase.com → New project (plan Free). Guarda la contraseña de la base de datos.
2. SQL Editor → pega `migration/schema.sql` entero y Run. (Si falla por tamaño, ve por trozos separados por `-- >>>`.)
3. Project Settings → API: copia **Project URL**, **anon/publishable key** y **service_role key** (esta última es secreta).
4. Authentication → Providers → Email: desactiva "Confirm email" y "Allow new users to sign up".

## 2. Cuentas
En tu ordenador, con el repo clonado y `npm install`:
    SUPABASE_URL=... SUPABASE_SERVICE_ROLE_KEY=... TEMP_PASSWORD='una-clave-larga' node migration/create-members.mjs
Todos entran con esa clave temporal y la cambian en Ajustes.

## 3. Configurar y desplegar (Cloudflare Workers, gratis)
1. En `.env` pon tu URL y publishable key en SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, VITE_SUPABASE_URL, VITE_SUPABASE_PUBLISHABLE_KEY (y los PROJECT_ID).
2. `npm run build`
3. `npx wrangler login` y luego `npx wrangler deploy --config .output/server/wrangler.json`
4. En el panel de Cloudflare → tu Worker → Settings → Variables: añade `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEY` y `SUPABASE_SERVICE_ROLE_KEY` (esta como secreto).
