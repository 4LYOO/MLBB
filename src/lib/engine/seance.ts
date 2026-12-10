/**
 * SALLE DU TEMPS — moteur de la séance de tryhard.
 *  - quel héros entraîné prendre face à leur compo (et avec la tienne), et pourquoi ;
 *  - conseils précis pour la partie selon la phase et la situation.
 */
import type { Hero, Tier } from "@/lib/domain";
import { matchup, synergy, type MatchupDatum } from "./draft";
import { tierValue } from "./tier";

export interface TrainPick {
  hero: Hero;
  score: number;
  /** Raisons pour (avantages) et contre (dangers). */
  pour: string[];
  contre: string[];
}

/** Classe les héros entraînés pour la partie qui arrive. */
export function rankTrained(
  trained: Hero[],
  ctx: { enemies: Hero[]; allies: Hero[]; combos: Map<string, string>; matchups?: MatchupDatum[]; tiers?: Record<string, Tier>; personal?: Record<string, { games: number; wins: number }> },
): TrainPick[] {
  return trained
    .map((h) => {
      const mus = ctx.enemies.map((e) => ({ e, m: matchup(h, e, ctx.matchups) }));
      const syns = ctx.allies.filter((a) => a.slug !== h.slug).map((a) => ({ a, s: synergy(h, a, ctx.combos, ctx.matchups) }));
      const counter = mus.length ? mus.reduce((s, x) => s + x.m.value, 0) / mus.length : 0;
      const syn = syns.length ? syns.reduce((s, x) => s + x.s.value, 0) / syns.length : 0;
      const me = ctx.personal?.[h.slug];
      const form = me && me.games >= 5 ? (me.wins / me.games - 0.5) * 2 : 0;
      const score = Math.round(Math.max(0, Math.min(100, 50 + counter * 60 + syn * 25 + tierValue(ctx.tiers?.[h.slug]) * 8 + form * 12)));
      const best = (rs: { text: string; value: number }[], pos: boolean) => rs.filter((r) => (pos ? r.value > 0 : r.value < 0)).sort((a, b) => Math.abs(b.value) - Math.abs(a.value))[0]?.text?.replace(/\.$/, "");
      const pour = [
        ...mus.filter((x) => x.m.value >= 0.25).sort((a, b) => b.m.value - a.m.value).slice(0, 2).map((x) => `Fort contre ${x.e.name}${best(x.m.reasons, true) ? ` : ${best(x.m.reasons, true)}` : ""}`),
        ...syns.filter((x) => x.s.value >= 0.25).sort((a, b) => b.s.value - a.s.value).slice(0, 1).map((x) => `Synergie avec ${x.a.name}${best(x.s.reasons, true) ? ` : ${best(x.s.reasons, true)}` : ""}`),
        ...(me && me.games >= 5 ? [`Ta forme : ${Math.round((me.wins / me.games) * 100)} % sur ${me.games} parties`] : []),
      ];
      const contre = mus
        .filter((x) => x.m.value <= -0.25)
        .sort((a, b) => a.m.value - b.m.value)
        .slice(0, 2)
        .map((x) => `${x.e.name} le contre${best(x.m.reasons, false) ? ` : ${best(x.m.reasons, false)}` : ""}`);
      return { hero: h, score, pour, contre };
    })
    .sort((a, b) => b.score - a.score);
}

export type Phase = "early" | "mid" | "late";
export type Etat = "avance" | "egalite" | "retard";

/** Périodes de la chronologie du coaching correspondant à une phase. */
export const PHASE_PERIODES: Record<Phase, string[]> = { early: ["0-2 min", "2-5 min"], mid: ["5-8 min", "8-12 min"], late: ["12 min +"] };

/** Conseil lié au pic de puissance du héros par rapport à la phase en cours. */
export function spikeAdvice(h: Hero, phase: Phase): string | null {
  const p = h.profile;
  if (!p) return null;
  const now = phase === "early" ? p.early : phase === "mid" ? p.mid : p.late;
  const peak = Math.max(p.early, p.mid, p.late);
  if (now >= peak && now >= 2) return `${h.name} est à son pic en ce moment : c'est le moment de forcer les combats et les objectifs.`;
  if (now <= 1) return `${h.name} est faible à ce stade : joue sûr, farm et attends ton pic (${p.late >= 2 ? "fin de partie" : p.mid >= 2 ? "milieu de partie" : "objets clés"}).`;
  const peakPhase = p.early === peak ? "début de partie" : p.mid === peak ? "milieu de partie" : "fin de partie";
  return `${h.name} tient bien ce moment, mais son pic arrive en ${peakPhase} : prépare les objectifs de cette période.`;
}
