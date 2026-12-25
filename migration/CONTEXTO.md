# Contexto del proyecto HELVETICA (para quien continúe, persona o IA)

Red social privada de 9 amigos (sara, andrea, angie, aaron, angeles, ricely, nirvana, sami, isa). Moderador: `aaron`.
Stack: React + TanStack Start/Router/Query + Supabase (auth, Postgres, storage) + Vite. Construida con Lovable.
Repos: `ninefold-gathering-place` (original, con los datos) y `helvetica9` (remix de Lovable en otra cuenta, backend propio y vacío).

## Qué pasó (24 dic 2026)
Lovable pausó el backend del proyecto original por falta de créditos: nadie podía entrar ni publicar. Se reactivó. Se montó un remix como plan B.

## Qué hay hecho
- Copia de seguridad (Ajustes, solo aaron): datos en JSON y archivos en zips. `src/lib/backup.functions.ts`, `src/components/network/backup-panel.tsx`.
- `migration/schema.sql` (todo el esquema), `migration/partes/01..34.sql` (el mismo, en trozos de ~3 KB),
  `migration/create-members.sql` (9 cuentas, contraseña temporal `helvetica2026`, cambio obligatorio al entrar),
  `migration/restore-backup.mjs` (carga una copia en un Supabase nuevo; requiere ordenador y la service_role key).
- Rachas protegidas el 24 y 25 dic 2026 (`src/lib/streak.ts`, migraciones 0024 y 0025).
- Animación de Navidad con disculpa (`src/components/network/xmas-greeting.tsx`), una vez por cuenta y dispositivo, hasta el 25 dic.
- Login directo (sin pantalla de prelogin) y mensajes de error de login más claros.

## Pendiente / ideas
- Salir de Lovable (Supabase propio + Cloudflare Workers): ver `migration/LEEME.md`. El despliegue no está probado de punta a punta.
- Hacer la copia de seguridad cada semana y guardarla fuera (iCloud/Drive).
- Rediseño de la home móvil estilo tarjetas: rama `wip/shi-home` en ninefold (sin terminar).
- Nunca subir claves secretas (service_role) al repo.
