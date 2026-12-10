import { createFileRoute } from "@tanstack/react-router";
import { Shell, PageError } from "@/components/network/shell";
import { ChatsPage } from "@/components/network/chats";
import { networkQuery } from "@/lib/network-data";
import { pageHead } from "@/lib/network";
export const Route = createFileRoute("/_authenticated/after-hours")({
  head: () => pageHead("AFTER HOURS"),
  loader: ({ context }) => context.queryClient.ensureQueryData(networkQuery()),
  errorComponent: PageError,
  notFoundComponent: () => <p>Page not found.</p>,
  pendingComponent: () => <p className="loading-text">CONNECTING TO THE NETWORK…</p>,
  component: () => (
    <Shell title="AFTER HOURS" number="04">
      <ChatsPage rooms />
    </Shell>
  ),
});
