import { createFileRoute } from "@tanstack/react-router";
import { FanficsPage } from "@/components/network/fanfics";
import { PageError } from "@/components/network/shell";
import { pageHead } from "@/lib/network";

export const Route = createFileRoute("/_authenticated/fanfics")({
  head: () => pageHead("FANFICS"),
  errorComponent: PageError,
  component: FanficsPage,
});
