import { createFileRoute, Outlet, redirect, useRouterState } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { Shell } from "@/components/network/shell";
import { networkQuery } from "@/lib/network-data";
import { XmasGreeting } from "@/components/network/xmas-greeting";

const TITLES: Record<string, string> = {
  "/dump": "DUMP.",
  "/home": "INICIO",
  "/members": "MIEMBROS",
  "/tienda": "TIENDA",
  "/mascota": "MASCOTA",
  "/settings": "AJUSTES",
  "/wall": "EL MURO",
  "/ausencias": "AUSENCIAS",
  "/apuntes": "APUNTES",
  "/chats": "CHATS",
  "/notifications": "NOTIFICACIONES",
};

// Sesión ya verificada en esta pestaña: evita 2 viajes a la red en cada cambio de pantalla.
let verifiedUserId: string | null = null;
if (typeof window !== "undefined") {
  supabase.auth.onAuthStateChange((_e, session) => {
    if (!session) verifiedUserId = null;
  });
}

function Layout() {
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  return (
    <Shell title={TITLES[pathname] ?? "HELVETICA"}>
      <Outlet />
      <XmasGreeting />
    </Shell>
  );
}

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async ({ context, location }) => {
    const {
      data: { session },
    } = await supabase.auth.getSession();
    const user = session?.user;
    if (!user) throw redirect({ to: "/auth" });
    if (verifiedUserId !== user.id) {
      const { data: profile } = await supabase
        .from("profiles")
        .select("id")
        .eq("id", user.id)
        .maybeSingle();
      if (!profile) throw redirect({ to: "/auth" });
      verifiedUserId = user.id;
    }
    if (user.user_metadata?.["must_change_password"] && location.pathname !== "/settings")
      throw redirect({ to: "/settings" });
    void context.queryClient.prefetchQuery(networkQuery());
  },
  loader: ({ context }) => context.queryClient.ensureQueryData(networkQuery()),
  component: Layout,
});
