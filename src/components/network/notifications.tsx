import { notificationText } from "@/lib/network-labels";
import { Bell, CheckCheck, ArrowUpRight } from "lucide-react";
import { useNetwork, SectionTitle, Empty } from "./shell";
import { useAction } from "./wall";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "@tanstack/react-router";

type Network = ReturnType<typeof useNetwork>;

function sameMoment(first: string, second: string) {
  return Date.parse(first) === Date.parse(second);
}

function uniqueEventAt<T extends { created_at: string }>(events: T[], createdAt: string) {
  const matches = events.filter((event) => sameMoment(event.created_at, createdAt));
  return matches.length === 1 ? matches[0] : undefined;
}

function notificationContext(body: string, createdAt: string, network: Network) {
  const message =
    body === "New private message"
      ? uniqueEventAt(
          network.messages.filter((item) => item.user_id !== network.user.id),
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

  return "";
}

export function NotificacionesPage() {
  const n = useNetwork();
  const action = useAction();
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
      {n.notifications.map((x) => {
        const context = notificationContext(x.body, x.created_at, n);
        const destination = x.body.startsWith("Nuevo apunte:")
          ? "/apuntes"
          : x.body.includes("message")
            ? "/chats"
            : x.body.includes("poll")
              ? "/polls"
              : "/wall";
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
