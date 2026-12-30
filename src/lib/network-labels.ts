const labels: Record<string, string> = {
  ALL: "TODO", GENERAL: "GENERAL", TEA: "CHISMES", BREAKING: "ÚLTIMA HORA",
  CONFESSIONS: "CONFESIONES", RANDOM: "ALEATORIO", "HOT TOPICS": "TEMAS CANDENTES", MEDIA: "GALERÍA",
  PROPOSITOS: "PROPÓSITOS 2027", direct: "DIRECTO", group: "GRUPO", room: "SALA",
};
export const RESOLUTION_MARKER = " tiene su propósito de 2027, y es: ";
export const isResolutionPost = (p: { special?: string | null; body: string }) =>
  p.special === "resolution_2027" || p.body.includes(RESOLUTION_MARKER);
export function networkLabel(value: string) { return labels[value] ?? value; }
export function notificationText(body: string) {
  if (body === "New private message") return "Nuevo mensaje privado";
  if (body === "New reply to your post") return "Nueva respuesta a tu publicación";
  if (body === "Someone reacted to your post") return "Nueva reacción en tu publicación";
  if (body.startsWith("New poll: ")) return `Nueva encuesta: ${body.slice(10)}`;
  const post = /^New (.+) post on The Wall$/.exec(body);
  if (post?.[1]) return `Nueva publicación de ${networkLabel(post[1].toUpperCase()).toLowerCase()} en el muro`;
  return body;
}
