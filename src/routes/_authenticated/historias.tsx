import { createFileRoute } from "@tanstack/react-router";
import { StoriesPage } from "@/components/network/stories";
import { PageError } from "@/components/network/shell";
import { pageHead } from "@/lib/network";

export const Route = createFileRoute("/_authenticated/historias")({
  head: () => pageHead("HISTORIAS"),
  errorComponent: PageError,
  component: StoriesPage,
});
