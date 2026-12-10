import { createFileRoute } from "@tanstack/react-router";
import { Shell, PageError } from "@/components/network/shell";
import { MiembrosPage } from "@/components/network/members";
import { networkQuery } from "@/lib/network-data";
import { pageHead } from "@/lib/network";
export const Route = createFileRoute("/_authenticated/members")({
  head: () => pageHead("MIEMBROS"),
  loader: ({ context }) => context.queryClient.ensureQueryData(networkQuery()),
  errorComponent: PageError,
  notFoundComponent: () => <p>Página no encontrada.</p>,
  pendingComponent: () => <p className="loading-text">CONECTANDO CON LA RED…</p>,
  component: () => (
    <Shell title="MIEMBROS" number="07">
      <MiembrosPage />
    </Shell>
  ),
});
