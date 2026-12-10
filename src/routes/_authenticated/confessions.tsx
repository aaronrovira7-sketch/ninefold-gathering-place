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
  head: () => pageHead("CONFESSIONS"),
  loader: ({ context }) => context.queryClient.ensureQueryData(networkQuery()),
  errorComponent: PageError,
  notFoundComponent: () => <p>Page not found.</p>,
  pendingComponent: () => <p className="loading-text">CONNECTING TO THE NETWORK…</p>,
  component: () => (
    <Shell title="CONFESSIONS" number="05">
      <Wall confession />
    </Shell>
  ),
});
