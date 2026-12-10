import type { Metadata } from "next";
import { PageHeader } from "@/components/ui";
import { DuoView } from "@/components/views/DuoView";

export const metadata: Metadata = { title: "Duo" };

export default function DuoPage() {
  return (
    <>
      <PageHeader kicker="À deux" title="Duo" subtitle="Duo : vos combos, paires et pools. Solo : tes champions, une fiche détaillée par héros et des conseils pour tryhard." />
      <DuoView />
    </>
  );
}
