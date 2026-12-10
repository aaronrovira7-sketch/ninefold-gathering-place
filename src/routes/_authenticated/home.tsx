import { createFileRoute } from "@tanstack/react-router";
import { Shell, PageError } from "@/components/network/shell";
import { HomePage } from "@/components/network/home";
import { networkQuery } from "@/lib/network-data";
import { pageHead } from "@/lib/network";
export const Route = createFileRoute("/_authenticated/home")({
  head: () => pageHead("HOME"),
  loader: ({ context }) => context.queryClient.ensureQueryData(networkQuery()),
  errorComponent: PageError,
  notFoundComponent: () => <p>Page not found.</p>,
  pendingComponent: () => <p className="loading-text">CONNECTING TO THE NETWORK…</p>,
  component: () => (
    <Shell title="HOME" number="01">
      <HomePage />
    </Shell>
  ),
});
