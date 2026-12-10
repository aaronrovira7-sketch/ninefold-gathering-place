import { Bell, CheckCheck, ArrowUpRight } from "lucide-react";
import { useNetwork, SectionTitle, Empty } from "./shell";
import { useAction } from "./wall";
import { supabase } from "@/integrations/supabase/client";
import { Link } from "@tanstack/react-router";
export function NotificationsPage() {
  const n = useNetwork();
  const action = useAction();
  return (
    <>
      <SectionTitle
        title="NOTHING GOES UNNOTICED."
        description="Every whisper, every reply. All in one place."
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
          <CheckCheck size={16} /> MARK ALL READ
        </button>
      </SectionTitle>
      {n.notifications.map((x) => (
        <article className={`notification panel ${!x.read ? "unread" : ""}`} key={x.id}>
          <Bell size={18} />
          <div>
            <p>{x.body}</p>
            <span>{new Date(x.created_at).toLocaleString("en-GB")}</span>
          </div>
          <Link
            to={
              x.body.includes("message") ? "/chats" : x.body.includes("poll") ? "/polls" : "/wall"
            }
            aria-label="Open activity"
          >
            <ArrowUpRight size={16} />
          </Link>
          {!x.read && (
            <button
              className="icon-button"
              aria-label="Mark notification read"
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
          title="ALL QUIET. FOR NOW."
          detail="You’ll hear about new posts, replies and private messages right here."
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
