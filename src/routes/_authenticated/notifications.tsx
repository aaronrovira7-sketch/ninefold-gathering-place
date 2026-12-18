import { createFileRoute } from "@tanstack/react-router";
import { PageError } from "@/components/network/shell";
import { NotificacionesPage } from "@/components/network/notifications";
import { networkQuery } from "@/lib/network-data";
import { pageHead } from "@/lib/network";
export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => pageHead("NOTIFICACIONES"),
  loader: ({ context }) => context.queryClient.ensureQueryData(networkQuery()),
  errorComponent: PageError,
  notFoundComponent: () => <p>Página no encontrada.</p>,
  pendingComponent: () => <p className="loading-text">CONECTANDO CON LA RED…</p>,
  component: () => (
    <>
      <NotificacionesPage />
    </>
  ),
});
