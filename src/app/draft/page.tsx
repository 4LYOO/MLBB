import type { Metadata } from "next";
import { DraftView } from "@/components/views/DraftView";

export const metadata: Metadata = { title: "Simulateur de draft" };

export default function DraftPage() {
  return (
    <>
      {/* Titre pour les lecteurs d'écran : à l'écran, l'onglet « Draft » suffit (plus de place pour le plateau). */}
      <h1 className="sr-only">Draft</h1>
      <DraftView />
    </>
  );
}
