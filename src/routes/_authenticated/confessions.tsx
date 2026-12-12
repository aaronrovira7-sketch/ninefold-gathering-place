import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/confessions")({
  beforeLoad: () => {
    throw redirect({ to: "/home" });
  },
});
