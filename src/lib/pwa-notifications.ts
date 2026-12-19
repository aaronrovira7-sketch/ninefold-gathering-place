import { supabase } from "@/integrations/supabase/client";
import { notificationText } from "./network-labels";

export function notificationDestination(body: string) {
  const lower = body.toLowerCase();
  if (lower.startsWith("nuevo apunte:") || lower.includes("apunte")) return "/apuntes";
  if (lower.includes("message") || lower.includes("mensaje") || lower.includes("chat"))
    return "/chats";
  if (lower.includes("poll") || lower.includes("encuesta")) return "/polls";
  if (lower.includes("helvetica ya")) return "/home";
  if (lower.includes("susurro")) return "/susurros";
  if (lower.includes("dump")) return "/dump";
  return "/wall";
}

export function canUsePwaNotifications() {
  return typeof window !== "undefined" && "Notification" in window;
}

export function getNotificationPermission(): NotificationPermission | "unsupported" {
  if (!canUsePwaNotifications()) return "unsupported";
  return Notification.permission;
}

export async function requestPwaNotificationPermission() {
  if (!canUsePwaNotifications()) return "unsupported" as const;
  if (Notification.permission === "granted") return "granted" as const;
  return await Notification.requestPermission();
}

export async function showPwaNotification({
  title = "HELVETICA",
  body,
  url = "/notifications",
  tag,
}: {
  title?: string;
  body: string;
  url?: string;
  tag?: string;
}) {
  // Con la app a la vista: aviso dentro de la app (sin permiso de sistema); en segundo plano: del sistema.
  if (typeof document !== "undefined" && document.visibilityState === "visible") {
    window.dispatchEvent(new CustomEvent("helvetica-toast", { detail: { title, body, url } }));
    return true;
  }
  if (!canUsePwaNotifications() || Notification.permission !== "granted") return false;
  const options: NotificationOptions = {
    body,
    icon: "/app-icon-192.png",
    badge: "/app-icon-192.png",
    tag: tag ?? `helvetica-${Date.now()}`,
    data: { url },
  };
  try {
    if ("serviceWorker" in navigator) {
      const registration = await navigator.serviceWorker.ready;
      await registration.showNotification(title, options);
      return true;
    }
  } catch {
    // Fallback to window.Notification if SW is not active (e.g. dev mode)
  }
  try {
    const notification = new Notification(title, options);
    notification.onclick = () => {
      window.focus();
      window.location.assign(url);
    };
    return true;
  } catch {
    return false;
  }
}

export async function notifyMember({
  userId,
  actorId,
  body,
}: {
  userId: string | null | undefined;
  actorId: string;
  body: string;
}) {
  if (!userId || userId === actorId) return;
  try {
    await supabase.from("notifications").insert({ user_id: userId, body });
  } catch {
    // Non-blocking: RLS or trigger-only environments safely ignore client inserts
  }
}

export function formatPushBody(rawBody: string) {
  return notificationText(rawBody);
}
