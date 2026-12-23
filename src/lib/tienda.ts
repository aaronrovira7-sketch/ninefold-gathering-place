/** La tienda de rachas abre el viernes 18 de diciembre de 2026 a las 23:00 (hora de Madrid, CET = UTC+1). */
export const STORE_OPENS_AT = Date.UTC(2026, 11, 18, 22, 0, 0);

export function storeCountdown(now = Date.now()) {
  const ms = Math.max(0, STORE_OPENS_AT - now);
  const total = Math.floor(ms / 1000);
  return {
    hours: Math.floor(total / 3600),
    minutes: Math.floor(total / 60) % 60,
    seconds: total % 60,
    finished: ms === 0,
  };
}

export const pad2 = (n: number) => String(n).padStart(2, "0");

export const storeIsOpen = (now = Date.now()) => now >= STORE_OPENS_AT;

export type StoreItem = {
  id: string;
  name: string;
  text: string;
  limit?: string;
  days: number;
  /** true si la función ya existe en la app; si no, se activa en cuanto esté lista. */
  live: boolean;
};

/** Funciones de la tienda de rachas: se desbloquean al llegar a esa racha de DUMP. */
export const STORE_ITEMS: StoreItem[] = [
  {
    id: "anon",
    name: "Posts anónimos de perfil",
    text: "3 posts de muro sin que se vea quién eres.",
    limit: "1 vez al mes",
    days: 5,
    live: false,
  },
  {
    id: "absence",
    name: "Quitar 1 ausencia",
    text: "Si tienes una ausencia, te la quitas.",
    limit: "1 vez por semana",
    days: 8,
    live: false,
  },
  {
    id: "banner",
    name: "Banner de perfil",
    text: "Una portada propia en tu perfil.",
    days: 10,
    live: false,
  },
  {
    id: "audio",
    name: "Notas de audio en el muro",
    text: "Graba tu voz y súbela a tus publicaciones.",
    days: 12,
    live: true,
  },
  {
    id: "video",
    name: "Vídeos en el muro",
    text: "Sube vídeos a tus publicaciones.",
    days: 15,
    live: false,
  },
  {
    id: "fanfic",
    name: "Publicar fanfics",
    text: "Escribe y publica tus historias.",
    days: 18,
    live: false,
  },
  {
    id: "snaps",
    name: "Instantáneas",
    text: "Fotos de 12 h con filtros de cara.",
    days: 20,
    live: true,
  },
  {
    id: "emoji",
    name: "Emoji de like personalizado",
    text: "Cambia la H por tu propio emoji.",
    days: 25,
    live: false,
  },
  {
    id: "live",
    name: "Directos LIVE",
    text: "Emite en directo para el círculo.",
    days: 28,
    live: false,
  },
  {
    id: "hat",
    name: "Hat, el chat de IA",
    text: "Acceso al chat de IA de Helvetica.",
    days: 30,
    live: false,
  },
];

export const SNAPS_DAYS = 20;
