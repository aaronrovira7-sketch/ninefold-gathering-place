import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/polls")({
  beforeLoad: () => {
    throw redirect({ to: "/home" });
  },
});
