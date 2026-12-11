const labels: Record<string, string> = {
  ALL: "TODO", GENERAL: "GENERAL", TEA: "CHISMES", BREAKING: "ÚLTIMA HORA",
  CONFESSIONS: "CONFESIONES", RANDOM: "ALEATORIO", "HOT TOPICS": "TEMAS CANDENTES", MEDIA: "GALERÍA",
  direct: "DIRECTO", group: "GRUPO", room: "SALA",
};
export function networkLabel(value: string) { return labels[value] ?? value; }
export function notificationText(body: string) {
  if (body === "New private message") return "Nuevo mensaje privado";
  if (body === "New reply to your post") return "Nueva respuesta a tu publicación";
  if (body === "Someone reacted to your post") return "Alguien ha reaccionado a tu publicación";
  if (body.startsWith("New poll: ")) return `Nueva encuesta: ${body.slice(10)}`;
  const post = /^New (.+) post on The Wall$/.exec(body);
  if (post?.[1]) return `Nueva publicación de ${networkLabel(post[1].toUpperCase()).toLowerCase()} en el muro`;
  return body;
}
