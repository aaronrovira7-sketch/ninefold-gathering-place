import { createFileRoute } from "@tanstack/react-router";
import { Shell, PageError } from "@/components/network/shell";
import { Wall } from "@/components/network/wall";
import { networkQuery } from "@/lib/network-data";
import { pageHead } from "@/lib/network";
import { z } from "zod";
export const Route = createFileRoute("/_authenticated/confessions")({
  validateSearch: z.object({
    q: z.string().optional(),
    category: z.string().optional(),
    sort: z.string().optional(),
    saved: z.boolean().optional(),
  }),
  head: () => pageHead("CONFESIONES"),
  loader: ({ context }) => context.queryClient.ensureQueryData(networkQuery()),
  errorComponent: PageError,
  notFoundComponent: () => <p>Página no encontrada.</p>,
  pendingComponent: () => <p className="loading-text">CONECTANDO CON LA RED…</p>,
  component: () => (
    <Shell title="CONFESIONES" number="05">
      <Wall confession />
    </Shell>
  ),
});
