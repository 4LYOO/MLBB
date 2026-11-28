"use client";
import Link from "next/link";
import { HeroAvatar, PageHeader } from "@/components/ui";
import { useData } from "@/lib/client/data";
import { usePersonal } from "@/lib/client/store";
import { useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { DataGate } from "./Loading";
import { LANE_FR, ROLES, ROLE_COLOR, ROLE_FR, type Role } from "@/lib/domain";


export function HeroesView() {
  return (
    <Suspense>
      <DataGate>
        <Inner />
      </DataGate>
    </Suspense>
  );
}

function Inner() {
  const role = useSearchParams().get("role") ?? undefined;
  const { model } = useData();
  const me = usePersonal();
  const favs = new Set(me.favorites.filter((f) => f.kind === "hero").map((f) => f.ref));
  const heroes = model.heroes.filter((h) => !role || h.roles.includes(role as never));
  return (
    <>
      <PageHeader kicker="Encyclopédie" title="Fiches héros" subtitle="Une fiche par héros : compétences, builds, emblèmes, counters, synergies, statistiques, conseils et historique des changements." />
      <div className="mb-4 flex flex-wrap gap-1">
        <Link href="/heros" className={`chip ${!role ? "border-gold text-gold" : ""}`}>
          Tous ({model.heroes.length})
        </Link>
        {ROLES.map((r) => (
          <Link key={r} href={`/heros?role=${r}`} className={`chip ${role === r ? "border-gold text-gold" : ""}`}>
            {ROLE_FR[r]}
          </Link>
        ))}
      </div>
      {/* 3 héros par ligne sur iPhone : plus de héros visibles d'un coup d'œil */}
      <div className="grid grid-cols-3 gap-2 sm:grid-cols-4 md:grid-cols-5 xl:grid-cols-7">
        {heroes.map((h) => (
          <Link key={h.slug} href={`/heros/${h.slug}`} className="card group flex min-w-0 flex-col items-center gap-1.5 rounded-[24px] px-1.5 pb-2.5 pt-3 text-center">
            <HeroAvatar hero={h} size={60} />
            <p className="w-full truncate text-sm font-semibold">
              {h.name} {favs.has(h.slug) && <span className="text-gold">♥</span>}
            </p>
            <p className="flex items-center gap-1 text-[10px] leading-none">
              {h.roles.map((r) => (
                <span key={r} style={{ color: ROLE_COLOR[r as Role] }}>
                  {ROLE_FR[r as Role]}
                </span>
              ))}
            </p>
            <p className="w-full truncate text-[10px] text-muted">{h.lanes.map((l) => LANE_FR[l].replace(" Lane", "")).join(" · ") || "Profil incomplet"}</p>
          </Link>
        ))}
      </div>
    </>
  );
}
