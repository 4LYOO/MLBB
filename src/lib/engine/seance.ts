/**
 * SALLE DU TEMPS — moteur de la séance de tryhard.
 *  - quel héros entraîné prendre face à leur compo (et avec la tienne), et pourquoi ;
 *  - conseils précis pour la partie selon la phase et la situation.
 */
import type { Hero, Lane, Tier } from "@/lib/domain";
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

// ------------------------------------------------------------------ Héros par lane
/** Héros de la séance par lane (compatibilité : anciennes séances sans répartition). */
export function heroesByLane(s: { lanes: Lane[]; heroes: string[]; heroesByLane?: Partial<Record<Lane, string[]>> }, lanesOf: (slug: string) => string[]): Record<string, string[]> {
  if (s.heroesByLane) return Object.fromEntries(s.lanes.map((l) => [l, s.heroesByLane![l] ?? []]));
  return Object.fromEntries(s.lanes.map((l, i) => [l, s.heroes.filter((h) => lanesOf(h).includes(l) || (i === 0 && !s.lanes.some((x) => lanesOf(h).includes(x))))]));
}

// ------------------------------------------------------------------ Duel de lane
export interface LaneDuel {
  hero: Hero;
  value: number;
  text: string;
}

/** Duels de lane : héros de la même lane que ton héros bat ou qui le battent (données mlbb.io, sinon mécaniques). */
export function laneDuels(h: Hero, lane: Lane, ctx: { heroes: Hero[]; matchups?: MatchupDatum[]; tiers?: Record<string, Tier> }) {
  const opps = ctx.heroes.filter((e) => e.slug !== h.slug && e.profile && !e.incomplete && e.lanes.includes(lane) && (!ctx.tiers || ctx.tiers[e.slug]));
  const all = opps.map((e) => {
    const m = matchup(h, e, ctx.matchups);
    const r = m.reasons.filter((x) => (m.value >= 0 ? x.value > 0 : x.value < 0)).sort((a, b) => Math.abs(b.value) - Math.abs(a.value))[0];
    return { hero: e, value: m.value, text: (r?.text ?? "").replace(/\.$/, "") };
  });
  const w = (e: Hero) => 0.5 + tierValue(ctx.tiers?.[e.slug]);
  return {
    gagne: all.filter((x) => x.value > 0.15).sort((a, b) => b.value * w(b.hero) - a.value * w(a.hero)).slice(0, 5),
    perd: all.filter((x) => x.value < -0.15).sort((a, b) => a.value * w(a.hero) - b.value * w(b.hero)).slice(0, 5),
  };
}

/**
 * Plan face à ton adversaire direct : qui domine quand (profils early/mid/late), avantage du matchup,
 * et quoi faire concrètement en lane.
 */
export function duelPlan(me: Hero, opp: Hero, matchups?: MatchupDatum[]): string[] {
  const a = me.profile;
  const b = opp.profile;
  if (!a || !b) return [];
  const m = matchup(me, opp, matchups);
  const out: string[] = [];
  const reason = m.reasons.sort((x, y) => Math.abs(y.value) - Math.abs(x.value))[0]?.text?.replace(/\.$/, "");
  if (m.value >= 0.25) out.push(`Matchup favorable${reason ? ` (${reason})` : ""} : joue agressif, prends la priorité de vague et force les échanges.`);
  else if (m.value <= -0.25) out.push(`Matchup défavorable${reason ? ` (${reason})` : ""} : ne force rien, farm sous ta tour et attends ton jungler ou ton pic.`);
  else out.push("Matchup équilibré : la lane se gagne aux pics de niveau (2 et 4) et à la priorité de vague.");
  const phase = (x: typeof a) => [x.early, x.mid, x.late];
  const [ae, am, al] = phase(a);
  const [be, bm, bl] = phase(b);
  if (ae > be) out.push(`Tu es plus fort que ${opp.name} en début de partie : utilise ton avantage avant son pic (pression, plaques, Tortue).`);
  else if (ae < be) out.push(`${opp.name} est plus fort que toi en début de partie : évite les échanges longs avant ton niveau 4 et ton premier objet.`);
  if (al > bl) out.push(`Tu le domines en fin de partie : si la lane est difficile, tiens l'égalité, le temps joue pour toi.`);
  else if (al < bl) out.push(`Il monte mieux en puissance que toi : termine la partie avant le late, force les objectifs au milieu de partie.`);
  else if (am !== bm) out.push(am > bm ? "Ton pic arrive au milieu de partie : c'est là que tu dois forcer les combats." : `Son pic arrive au milieu de partie : sois prudent après son 2e objet.`);
  if (b.mobility >= 3 && (me.profile!.tags.includes("lockdown") || me.profile!.tags.includes("antidash"))) out.push(`Garde ton contrôle pour le moment où ${opp.name} utilise sa mobilité.`);
  if (b.cc >= 3) out.push(`${opp.name} a beaucoup de contrôle : reste hors de portée de son engage quand ton jungler n'est pas là.`);
  if (b.sustain >= 3) out.push(`${opp.name} se soigne beaucoup : prends la réduction de soins tôt (Hallebarde des mers / Glace de domination).`);
  return out;
}

// ------------------------------------------------------------------ Défis de maîtrise
export interface Defi {
  titre: string;
  fait: boolean;
  detail: string;
}

/** Défis progressifs pour devenir excellent sur un héros, mesurés avec tes chiffres. */
export function masteryChallenges(stat: { matches: number | null; winRate: number | null } | undefined, journal: { result: "win" | "loss"; tags?: string[] }[]): Defi[] {
  const n = stat?.matches ?? 0;
  const wr = stat?.winRate ?? null;
  const lanesWon = journal.filter((m) => m.tags?.includes("lane-gagnee")).length;
  const carry = journal.filter((m) => m.tags?.includes("carry")).length;
  return [
    { titre: "20 parties cette saison", fait: n >= 20, detail: `${n}/20 : le minimum pour connaître ses pics et ses matchups.` },
    { titre: "55 % de victoires sur 20 parties", fait: n >= 20 && (wr ?? 0) >= 55, detail: wr != null ? `Actuellement ${wr.toFixed(1).replace(".", ",")} % sur ${n} parties.` : "Importe tes « Héros favoris » pour le suivre." },
    { titre: "50 parties à 55 % ou plus", fait: n >= 50 && (wr ?? 0) >= 55, detail: "Niveau « main » : le héros devient un pick de confiance en classé." },
    { titre: "Gagner sa lane 5 fois (annotations)", fait: lanesWon >= 5, detail: `${lanesWon}/5 parties annotées « Lane gagnée ».` },
    { titre: "Porter l'équipe 3 fois (annotations)", fait: carry >= 3, detail: `${carry}/3 parties annotées « J'ai carry ».` },
  ];
}
