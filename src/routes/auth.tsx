import { createFileRoute } from "@tanstack/react-router";
import { Access } from "@/components/network/access";
import { pageHead } from "@/lib/network";
export const Route = createFileRoute("/auth")({
  head: () => pageHead("Private access"),
  component: () => <Access />,
});
