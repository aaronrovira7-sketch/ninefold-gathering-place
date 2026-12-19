import { createFileRoute } from "@tanstack/react-router";
import { PageError } from "@/components/network/shell";
import { MascotaPage } from "@/components/network/mascota";
import { PetCard } from "@/components/network/pet";
import { networkQuery } from "@/lib/network-data";
import { pageHead } from "@/lib/network";

export const Route = createFileRoute("/_authenticated/mascota")({
  head: () => pageHead("MASCOTA"),
  loader: async ({ context }) => {
    await context.queryClient.ensureQueryData(networkQuery());
  },
  errorComponent: PageError,
  notFoundComponent: () => <p>Página no encontrada.</p>,
  pendingComponent: () => <p className="loading-text">ABRIENDO ELECCIONES…</p>,
  component: () => (
    <>
      <PetCard />
      <MascotaPage />
    </>
  ),
});
