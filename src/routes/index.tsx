import { createFileRoute } from "@tanstack/react-router";
import { Access } from "@/components/network/access";
import { pageHead } from "@/lib/network";
export const Route = createFileRoute("/")({
  head: () => pageHead("El subsuelo"),
  component: () => <Access intro />,
});
