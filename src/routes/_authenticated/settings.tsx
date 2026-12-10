import { createFileRoute } from "@tanstack/react-router";
import { Shell, PageError } from "@/components/network/shell";
import { SettingsPage } from "@/components/network/settings";
import { networkQuery } from "@/lib/network-data";
import { pageHead } from "@/lib/network";
export const Route = createFileRoute("/_authenticated/settings")({
  head: () => pageHead("SETTINGS"),
  loader: ({ context }) => context.queryClient.ensureQueryData(networkQuery()),
  errorComponent: PageError,
  notFoundComponent: () => <p>Page not found.</p>,
  pendingComponent: () => <p className="loading-text">CONNECTING TO THE NETWORK…</p>,
  component: () => (
    <Shell title="SETTINGS" number="09">
      <SettingsPage />
    </Shell>
  ),
});
