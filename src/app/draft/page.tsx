import type { Metadata } from "next";
import { DraftView } from "@/components/views/DraftView";
import { Shortcuts } from "@/components/layout/Shortcuts";

export const metadata: Metadata = { title: "Simulateur de draft" };

export default function DraftPage() {
  return (
    <>
      {/* Titre pour les lecteurs d'écran : à l'écran, l'onglet « Draft » suffit (plus de place pour le plateau). */}
      <h1 className="sr-only">Draft</h1>
      <div className="mb-3">
        <Shortcuts compact />
      </div>
      <DraftView />
    </>
  );
}
