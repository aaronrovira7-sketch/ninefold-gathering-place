import { createFileRoute } from "@tanstack/react-router";
import { Shell, PageError } from "@/components/network/shell";
import { ApuntesPage } from "@/components/network/apuntes";
import { networkQuery } from "@/lib/network-data";
import { apuntesQuery } from "@/lib/apuntes";
import { pageHead } from "@/lib/network";

export const Route = createFileRoute("/_authenticated/apuntes")({
  head: () => pageHead("APUNTES"),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(networkQuery()),
      context.queryClient.ensureQueryData(apuntesQuery()),
    ]);
  },
  errorComponent: PageError,
  notFoundComponent: () => <p>Página no encontrada.</p>,
  pendingComponent: () => <p className="loading-text">ABRIENDO LA BIBLIOTECA…</p>,
  component: () => (
    <Shell title="APUNTES">
      <ApuntesPage />
    </Shell>
  ),
});
