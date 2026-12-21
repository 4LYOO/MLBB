import config from "@data/config.json";
import { EMBLEM_BY_ARCHETYPE, archetypeOf, checkBuild } from "@/lib/engine/builds";
import { isStale, latestSnapshot, trendReference, type Model, type StatSnapshot } from "./model";
import { computeTiers, type TierEntry } from "@/lib/engine/tier";
import { PERIODS, RANKS, type Hero, type HeroStat, type Period, type Rank, type Source, type Tier } from "@/lib/domain";

/** Rang par défaut : celui de ton niveau (data/config.json → niveau.rangStats, Mythical Glory+). */
export const DEFAULT_RANK = config.niveau.rangStats as Rank;
export const parseRank = (v: unknown): Rank => (RANKS.includes(v as Rank) ? (v as Rank) : DEFAULT_RANK);
/**
 * Période par défaut des stats (data/config.json → niveau.periodeStats).
 * En début de saison, mets "3d" : chez mlbb.io, les périodes longues restent
 * figées sur l'ancien patch pendant quelques jours. Repasse à "7d" ensuite.
 */
export const DEFAULT_PERIOD: Period = PERIODS.includes(config.niveau.periodeStats as Period) ? (config.niveau.periodeStats as Period) : "7d";
export const parsePeriod = (v: unknown): Period => (PERIODS.includes(v as Period) ? (v as Period) : DEFAULT_PERIOD);

export interface StatsContext {
  heroes: Hero[];
  snap: StatSnapshot;
  tiers: TierEntry[];
  tierMap: Record<string, Tier>;
  statMap: Record<string, HeroStat>;
  source: Source | null;
  stale: boolean;
  trend: { stats: HeroStat[] | null; label: string };
}

export function statsContext(m: Model, rank: Rank, period: Period): StatsContext {
  const snap = latestSnapshot(m, rank, period);
  const tiers = computeTiers(snap.stats);
  return {
    heroes: m.heroes,
    snap,
    tiers,
    tierMap: Object.fromEntries(tiers.map((t) => [t.slug, t.tier])),
    statMap: Object.fromEntries(snap.stats.map((s) => [s.slug, s])),
    source: snap.sourceId ? (m.sourceById.get(snap.sourceId) ?? null) : null,
    stale: snap.capturedAt ? isStale(snap.dataAsOf ?? snap.capturedAt) : false,
    trend: trendReference(m, snap),
  };
}

export function personalByHero(matches: { hero: string; result: "win" | "loss" }[]): Record<string, { games: number; wins: number }> {
  const out: Record<string, { games: number; wins: number }> = {};
  for (const m of matches) {
    const a = (out[m.hero] ??= { games: 0, wins: 0 });
    a.games++;
    if (m.result === "win") a.wins++;
  }
  return out;
}

/**
 * Maîtrise d'un joueur par héros : journal de l'appli + statistiques du profil du jeu (capture).
 * Pour chaque héros, on garde la source qui a le plus de parties (souvent le profil du jeu).
 */
export function masteryOf(
  matches: { hero: string; result: "win" | "loss"; player?: string }[],
  player: { id: string; heroStats?: Record<string, { matches: number | null; winRate: number | null }>; heroStatsSaison?: Record<string, { matches: number | null; winRate: number | null }> } | undefined,
): Record<string, { games: number; wins: number }> {
  const own = personalByHero(player ? matches.filter((m) => (m.player ?? "moi") === player.id) : matches);
  // Saison actuelle d'abord (forme du moment), puis toutes saisons si elles comptent plus de parties.
  for (const [hero, st] of [...Object.entries(player?.heroStatsSaison ?? {}), ...Object.entries(player?.heroStats ?? {})]) {
    if (st.matches == null || st.winRate == null) continue;
    if (st.matches > (own[hero]?.games ?? 0)) own[hero] = { games: st.matches, wins: Math.round((st.matches * st.winRate) / 100) };
  }
  return own;
}

/** Build de la communauté mlbb.io pour un héros, avec sa vérification (cohérence avec les dégâts). */
export function communityBuild(m: Model, hero: Hero) {
  const build = m.builds.find((b) => b.hero === hero.slug && b.sourceId === "mlbbio");
  if (!build) return null;
  const check = checkBuild(
    hero,
    build.items.map((s) => {
      const it = m.items.find((i) => i.slug === s);
      return { slug: s, name: it?.name ?? s, stats: it?.stats ?? null };
    }),
  );
  return { build, check };
}

/**
 * Emblème conseillé : celui de la communauté mlbb.io si l'échantillon est solide
 * (≥ 5 builds et ≥ 40 % d'entre eux), sinon le modèle de l'appli selon l'archétype.
 */
export function bestEmblem(m: Model, hero: Hero): { emblem: string; talents: string[]; source: "mlbbio" | "editorial"; detail: string } {
  const ec = m.details.get(hero.slug)?.extras?.emblemConsensus;
  if (ec?.main?.name && (ec.sampleSize ?? 0) >= 5 && (ec.main.share ?? 0) >= 0.4)
    return { emblem: ec.main.name.toLowerCase(), talents: (ec.talents ?? []).map((t) => t.name), source: "mlbbio", detail: `${ec.main.count}/${ec.sampleSize} builds de la communauté mlbb.io` };
  const e = EMBLEM_BY_ARCHETYPE[archetypeOf(hero)];
  return { emblem: e.emblem, talents: [...e.talents], source: "editorial", detail: e.why };
}
