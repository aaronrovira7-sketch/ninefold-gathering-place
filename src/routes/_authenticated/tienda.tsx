import { createFileRoute } from "@tanstack/react-router";
import { Shell, PageError } from "@/components/network/shell";
import { TiendaPage } from "@/components/network/novedades";
import { networkQuery } from "@/lib/network-data";
import { pageHead } from "@/lib/network";

export const Route = createFileRoute("/_authenticated/tienda")({
  head: () => pageHead("TIENDA"),
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(networkQuery());
  },
  errorComponent: PageError,
  notFoundComponent: () => <p>Página no encontrada.</p>,
  pendingComponent: () => <p className="loading-text">ABRIENDO TIENDA…</p>,
  component: () => (
    <Shell title="TIENDA">
      <TiendaPage />
    </Shell>
  ),
});
