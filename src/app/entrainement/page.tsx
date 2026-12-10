import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { SalleView } from "@/components/salle/SalleView";

export const metadata: Metadata = { title: "Salle du temps" };

export default function SallePage() {
  return (
    <>
      <PageHeader kicker="Séance de tryhard" title="Salle du temps" subtitle="Choisis ton rôle et les héros que tu entraînes : l'appli te guide de la draft à la fin de chaque partie." />
      <SalleView />
    </>
  );
}
