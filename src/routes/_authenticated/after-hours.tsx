import { createFileRoute, redirect } from "@tanstack/react-router";

export const Route = createFileRoute("/_authenticated/after-hours")({
  beforeLoad: () => {
    throw redirect({ to: "/home" });
  },
});
