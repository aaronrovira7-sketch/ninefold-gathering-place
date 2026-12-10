import { createFileRoute } from "@tanstack/react-router";
import { Shell, PageError } from "@/components/network/shell";
import { ChatsPage } from "@/components/network/chats";
import { networkQuery } from "@/lib/network-data";
import { pageHead } from "@/lib/network";
export const Route = createFileRoute("/_authenticated/after-hours")({
  head: () => pageHead("TRASNOCHANDO"),
  loader: ({ context }) => context.queryClient.ensureQueryData(networkQuery()),
  errorComponent: PageError,
  notFoundComponent: () => <p>Página no encontrada.</p>,
  pendingComponent: () => <p className="loading-text">CONECTANDO CON LA RED…</p>,
  component: () => (
    <Shell title="TRASNOCHANDO" number="04">
      <ChatsPage rooms />
    </Shell>
  ),
});
