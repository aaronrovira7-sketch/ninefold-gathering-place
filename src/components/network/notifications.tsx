import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { notificationText } from "@/lib/network-labels";
import { messageActivityQuery } from "@/lib/network-data";
import {
  getNotificationPermission,
  notificationDestination,
  requestPwaNotificationPermission,
  showPwaNotification,
} from "@/lib/pwa-notifications";
import { Bell, BellRing, CheckCheck, ArrowUpRight, Smartphone } from "lucide-react";
import { useNetwork, SectionTitle, Empty } from "./shell";
import { useAction } from "./wall";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "@tanstack/react-router";

type Network = ReturnType<typeof useNetwork>;

function sameMoment(first: string, second: string) {
  return Math.abs(Date.parse(first) - Date.parse(second)) < 5000;
}

function uniqueEventAt<T extends { created_at: string }>(events: T[], createdAt: string) {
  const matches = events.filter((event) => sameMoment(event.created_at, createdAt));
  return matches.length === 1 ? matches[0] : undefined;
}

function notificationContext(
  body: string,
  createdAt: string,
  network: Network,
  recentMessages: Array<{ user_id: string; conversation_id: string; created_at: string }>,
) {
  const message =
    body === "New private message"
      ? uniqueEventAt(
          recentMessages.filter((item) => item.user_id !== network.user.id),
          createdAt,
        )
      : undefined;
  if (message) {
    const author = network.profiles.find((profile) => profile.id === message.user_id);
    const conversation = network.conversations.find((item) => item.id === message.conversation_id);
    return author
      ? `@${author.username} escribió en ${conversation?.name ?? "tu conversación"}`
      : (conversation?.name ?? "");
  }

  const comment =
    body === "New reply to your post" ? uniqueEventAt(network.comments, createdAt) : undefined;
  if (comment) {
    const author = network.profiles.find((profile) => profile.id === comment.user_id);
    const post = network.posts.find((item) => item.id === comment.post_id);
    if (author) {
      return `@${author.username} respondió a ${post?.anonymous ? "tu confesión" : "tu publicación"}`;
    }
  }

  const post =
    body.startsWith("New ") && body.endsWith(" post on The Wall")
      ? uniqueEventAt(network.posts, createdAt)
      : undefined;
  if (post?.author_id) {
    const author = network.profiles.find((profile) => profile.id === post.author_id);
    return author ? `Publicado por @${author.username}` : "";
  }

  const poll = body.startsWith("New poll: ") ? uniqueEventAt(network.polls, createdAt) : undefined;
  if (poll) {
    const author = network.profiles.find((profile) => profile.id === poll.user_id);
    return author ? `Encuesta creada por @${author.username}` : "";
  }

  if (body === "Someone reacted to your post") {
    const myPostIds = new Set(
      network.posts.filter((p) => p.author_id === network.user.id).map((p) => p.id),
    );
    const matchingReactions = network.reactions.filter(
      (r) => myPostIds.has(r.post_id) && r.user_id !== network.user.id,
    );
    const latest = matchingReactions[matchingReactions.length - 1];
    if (latest) {
      const actor = network.profiles.find((profile) => profile.id === latest.user_id);
      if (actor) {
        return `@${actor.username} te dio H en una publicación`;
      }
    }
    return "Interacción en tu publicación del muro";
  }

  return "";
}

export function NotificacionesPage() {
  const n = useNetwork();
  const recentMessages = useQuery(messageActivityQuery());
  const action = useAction();
  const [permission, setPermission] = useState(getNotificationPermission);
  const [pushFeedback, setPushFeedback] = useState("");

  async function enableMobileNotifications() {
    const next = await requestPwaNotificationPermission();
    setPermission(next);
    if (next === "granted") {
      await showPwaNotification({
        title: "HELVETICA",
        body: "Avisos activados: recibirás interacciones del círculo en tu móvil.",
        url: "/notifications",
        tag: "helvetica-test-push",
      });
      setPushFeedback("Notificaciones activadas en este dispositivo.");
    } else if (next === "denied") {
      setPushFeedback("Permiso bloqueado. Actívalo en los ajustes del navegador o de la app.");
    }
  }

  return (
    <>
      <SectionTitle
        title="NOTIFICACIONES"
        description="Respuestas, mensajes y actividad del círculo."
      >
        <button
          className="primary-button compact"
          disabled={!n.notifications.some((x) => !x.read) || action.isPending}
          onClick={() =>
            action.mutate(() =>
              supabase.from("notifications").update({ read: true }).eq("user_id", n.user.id),
            )
          }
        >
          <CheckCheck size={16} /> MARCAR TODO COMO LEÍDO
        </button>
      </SectionTitle>
      <section className="panel pwa-notify-card" aria-label="Notificaciones en el móvil">
        <div className="pwa-notify-copy">
          <Smartphone size={20} />
          <div>
            <strong>Avisos en el móvil (Web App)</strong>
            <span>
              {permission === "granted"
                ? "Activos cuando la app está abierta o en segundo plano."
                : permission === "denied"
                  ? "Bloqueados en el navegador. Habilítalos desde Ajustes."
                  : permission === "unsupported"
                    ? "En iPhone/iPad instala la web en pantalla de inicio para recibir avisos."
                    : "Recibe un aviso en tu teléfono cuando alguien reaccione, comente o te escriba."}
            </span>
          </div>
        </div>
        <div className="pwa-notify-actions">
          {permission === "granted" ? (
            <button
              type="button"
              className="secondary-button compact"
              onClick={() =>
                void showPwaNotification({
                  title: "HELVETICA",
                  body: "Prueba de aviso en tu móvil.",
                  url: "/notifications",
                  tag: "helvetica-test-push",
                })
              }
            >
              <BellRing size={15} /> PROBAR AVISO
            </button>
          ) : (
            permission !== "unsupported" && (
              <button
                type="button"
                className="primary-button compact"
                onClick={() => void enableMobileNotifications()}
              >
                <BellRing size={15} /> ACTIVAR EN EL MÓVIL
              </button>
            )
          )}
        </div>
        {pushFeedback && (
          <p className="pwa-notify-feedback" role="status">
            {pushFeedback}
          </p>
        )}
      </section>
      {n.notifications.map((x) => {
        const context = notificationContext(x.body, x.created_at, n, recentMessages.data ?? []);
        const destination = notificationDestination(x.body);
        return (
          <article className={`notification panel ${!x.read ? "unread" : ""}`} key={x.id}>
            <Bell size={18} />
            <div>
              <p>{notificationText(x.body)}</p>
              {context && <span className="notification-context">{context}</span>}
              <span>
                {new Date(x.created_at).toLocaleString("es-ES", {
                  day: "numeric",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
              </span>
            </div>
            <Link to={destination} aria-label="Abrir actividad">
              <ArrowUpRight size={16} />
            </Link>
            {!x.read && (
              <button
                className="icon-button"
                aria-label="Marcar notificación como leída"
                onClick={() =>
                  action.mutate(() =>
                    supabase.from("notifications").update({ read: true }).eq("id", x.id),
                  )
                }
              >
                <CheckCheck size={17} />
              </button>
            )}
          </article>
        );
      })}
      {!n.notifications.length && (
        <Empty
          icon={Bell}
          title="TODO EN CALMA. POR AHORA."
          detail="Aquí verás las nuevas publicaciones, respuestas y mensajes privados."
        />
      )}
      {action.error && (
        <p className="form-error" role="alert">
          {action.error.message}
        </p>
      )}
    </>
  );
}
