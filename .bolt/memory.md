# Project memory

## Product intent & audience

- Red social en tiempo real (Vite + React) con feed/muro, comentarios, reacciones, encuestas, salas, chats directos y notificaciones push.
- Existe una hoja de ruta propia del proyecto con secciones pendientes (p. ej. "DM Y RENDIMIENTO"); las tareas de mejora se alinean con ella.
- Prioridad del usuario: rendimiento y fluidez percibida muy altos.

## Brand personality & voice

- Comunicación al usuario en español, tono cercano y claro.

## Visual design & UX direction

- Expectativa de interacción instantánea: cambios en feed y chats deben reflejarse sin recargas ni parpadeos.

## Decisions, constraints & rationale

- Sustituidas las recargas globales de datos por actualizaciones quirúrgicas de caché: cada evento (comentario, reacción, publicación, encuesta, sala) actualiza solo el elemento afectado en lugar de relanzar ~14 consultas.
- Mensajes nuevos en chats abiertos se añaden directamente a la caché (y ediciones/borrados se aplican in situ), en vez de volver a descargar el historial (~100 mensajes).
- Las notificaciones push se conservaron sin cambios.
- Gestión de dependencias: npm falla por un problema conocido con `bun.lock`; usar bun vía `npx` para instalar.
- Verificación: batería de 20 pruebas y build del proyecto; ambos pasan tras los cambios.

## Open questions & assumptions

- Pendiente medir en vivo la mejora de rendimiento real desde la vista previa.
- Pendiente verificar simultaneidad con dos miembros conectados a la vez (vista previa en vivo).