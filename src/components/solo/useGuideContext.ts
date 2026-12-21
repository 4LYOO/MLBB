"use client";
/** Données partagées par la fiche champion et le mode Solo (tiers Mythical Glory+, matchups, combos). */
import { useMemo } from "react";
import { useData } from "@/lib/client/data";
import { DEFAULT_PERIOD, DEFAULT_RANK, statsContext } from "@/lib/data/views";
import { comboMap } from "@/lib/engine/editorial";

export function useGuideContext() {
  const { model } = useData();
  return useMemo(() => {
    const ctx = statsContext(model, DEFAULT_RANK, DEFAULT_PERIOD);
    return {
      model,
      heroes: model.heroes,
      combos: comboMap(),
      matchups: model.matchups.map((m) => ({ slug: m.slug, other: m.other, kind: m.kind, score: m.score, unit: m.unit, sourceId: m.sourceId })),
      tiers: ctx.tierMap,
      stats: ctx.statMap,
    };
  }, [model]);
}
