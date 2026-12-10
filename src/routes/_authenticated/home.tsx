import { createFileRoute } from "@tanstack/react-router";
import { Shell, PageError } from "@/components/network/shell";
import { HomePage } from "@/components/network/home";
import { networkQuery } from "@/lib/network-data";
import { pageHead } from "@/lib/network";
export const Route = createFileRoute("/_authenticated/home")({
  head: () => pageHead("INICIO"),
  loader: ({ context }) => context.queryClient.ensureQueryData(networkQuery()),
  errorComponent: PageError,
  notFoundComponent: () => <p>Página no encontrada.</p>,
  pendingComponent: () => <p className="loading-text">CONECTANDO CON LA RED…</p>,
  component: () => (
    <Shell title="INICIO" number="01">
      <HomePage />
    </Shell>
  ),
});
