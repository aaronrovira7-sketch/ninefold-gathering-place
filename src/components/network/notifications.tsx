import { notificationText } from "@/lib/network-labels";
import { Bell, CheckCheck, ArrowUpRight } from "lucide-react";
import { useNetwork, SectionTitle, Empty } from "./shell";
import { useAction } from "./wall";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "@tanstack/react-router";
export function NotificacionesPage() {
  const n = useNetwork();
  const action = useAction();
  return (
    <>
      <SectionTitle
        title="NADA PASA DESAPERCIBIDO."
        description="Cada susurro, cada respuesta. Todo en un mismo lugar."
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
      {n.notifications.map((x) => (
        <article className={`notification panel ${!x.read ? "unread" : ""}`} key={x.id}>
          <Bell size={18} />
          <div>
            <p>{notificationText(x.body)}</p>
            <span>{new Date(x.created_at).toLocaleString("es-ES")}</span>
          </div>
          <Link
            to={
              x.body.includes("message") ? "/chats" : x.body.includes("poll") ? "/polls" : "/wall"
            }
            aria-label="Abrir actividad"
          >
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
      ))}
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
