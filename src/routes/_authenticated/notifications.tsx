import { createFileRoute } from "@tanstack/react-router";
import { Shell, PageError } from "@/components/network/shell";
import { NotificationsPage } from "@/components/network/notifications";
import { networkQuery } from "@/lib/network-data";
import { pageHead } from "@/lib/network";
export const Route = createFileRoute("/_authenticated/notifications")({
  head: () => pageHead("NOTIFICATIONS"),
  loader: ({ context }) => context.queryClient.ensureQueryData(networkQuery()),
  errorComponent: PageError,
  notFoundComponent: () => <p>Page not found.</p>,
  pendingComponent: () => <p className="loading-text">CONNECTING TO THE NETWORK…</p>,
  component: () => (
    <Shell title="NOTIFICATIONS" number="08">
      <NotificationsPage />
    </Shell>
  ),
});
