import { createFileRoute } from "@tanstack/react-router";
import { Shell, PageError } from "@/components/network/shell";
import { DumpPage } from "@/components/network/dump";
import { networkQuery } from "@/lib/network-data";
import { dumpQuery, madridDay } from "@/lib/dump";
import { pageHead } from "@/lib/network";
export const Route = createFileRoute("/_authenticated/dump")({
  head: () => pageHead("DUMP."),
  loader: async ({ context }) => {
    await Promise.all([
      context.queryClient.ensureQueryData(networkQuery()),
      context.queryClient.ensureQueryData(dumpQuery(madridDay().slice(0, 7))),
    ]);
  },
  errorComponent: PageError,
  notFoundComponent: () => <p>Página no encontrada.</p>,
  pendingComponent: () => <p className="loading-text">CARGANDO LOS MOMENTOS…</p>,
  component: () => (
    <Shell title="DUMP." number="10">
      <DumpPage />
    </Shell>
  ),
});
