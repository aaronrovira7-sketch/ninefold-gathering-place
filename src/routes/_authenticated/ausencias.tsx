import { createFileRoute } from "@tanstack/react-router";
import { Shell, PageError } from "@/components/network/shell";
import { AusenciasPage } from "@/components/network/ausencias";
import { networkQuery } from "@/lib/network-data";
import { pageHead } from "@/lib/network";

export const Route = createFileRoute("/_authenticated/ausencias")({
  head: () => pageHead("AUSENCIAS"),
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(networkQuery());
  },
  errorComponent: PageError,
  notFoundComponent: () => <p>Página no encontrada.</p>,
  pendingComponent: () => <p className="loading-text">ABRIENDO AUSENCIAS…</p>,
  component: () => (
    <Shell title="AUSENCIAS">
      <AusenciasPage />
    </Shell>
  ),
});
