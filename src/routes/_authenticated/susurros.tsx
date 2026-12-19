import { createFileRoute } from "@tanstack/react-router";
import { PageError } from "@/components/network/shell";
import { SusurrosPage } from "@/components/network/susurros";
import { networkQuery } from "@/lib/network-data";
import { pageHead } from "@/lib/network";

export const Route = createFileRoute("/_authenticated/susurros")({
  head: () => pageHead("SUSURROS"),
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(networkQuery());
  },
  errorComponent: PageError,
  notFoundComponent: () => <p>Página no encontrada.</p>,
  pendingComponent: () => <p className="loading-text">ABRIENDO SUSURROS…</p>,
  component: () => (
    <>
      <SusurrosPage />
    </>
  ),
});
