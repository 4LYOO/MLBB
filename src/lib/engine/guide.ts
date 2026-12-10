/**
 * FICHE CHAMPION — aide détaillée pour un héros que vous jouez.
 * Tout est calculé à partir des données de l'appli (profils, matchups mlbb.io, synergies, tiers
 * Mythical Glory+, builds vérifiés) : rien n'est inventé, et chaque conseil dit d'où il vient.
 */
import { LANE_FR, type Hero, type HeroStat, type Lane, type Tag, type Tier } from "@/lib/domain";
import { matchup, synergy, type MatchupDatum, type Reason } from "./draft";

/** Situations où le héros brille, selon ses mécaniques. */
const PICK_WHEN: Partial<Record<Tag, string>> = {
  antidash: "Contre des compos très mobiles (assassins, combattants à dashs) : tu neutralises leurs entrées.",
  antiheal: "Contre des héros qui se soignent beaucoup : ta réduction de soins est intégrée.",
  antitank: "Contre des compos avec 2 tanks ou plus : tes dégâts en % de PV les font fondre.",
  aoecc: "Quand ton équipe a des dégâts de zone : tes contrôles de zone préparent les teamfights.",
  engage: "Quand ton équipe manque d'initiation : c'est toi qui lances les combats.",
  protect: "Quand ton équipe a un carry fragile (tireur, mage) à protéger.",
  antidive: "Contre des assassins qui plongent sur ta backline.",
  lockdown: "Contre des carries fragiles et mobiles : ton contrôle ciblé les attrape.",
  poke: "Contre des compos lentes et sans engage : tu les harcèles avant chaque objectif.",
  splitpush: "Quand ton équipe peut tenir à 4 : tu crées la pression sur une lane latérale.",
  global: "Pour jouer vite sur toute la carte (rotations, objectifs).",
  earlygame: "Pour prendre l'avantage tôt : Tortue, invasions, finir avant 15 minutes.",
  latecarry: "Quand ton équipe peut tenir le début de partie : tu gagnes la fin.",
  teamfightult: "Quand la partie se joue en teamfights à 5 autour des objectifs.",
  pick: "Pour attraper des cibles isolées et transformer chaque pick en objectif.",
  burst: "Contre des carries fragiles : tu les élimines avant qu'ils jouent.",
  heal: "Quand ton équipe joue de longs combats (soins alliés).",
  shield: "Quand ton équipe doit encaisser du burst (boucliers).",
  silence: "Contre des héros qui dépendent de leurs compétences.",
  taunt: "Pour forcer les ennemis clés à venir vers ton équipe.",
  immune: "Contre beaucoup de contrôles : tes fenêtres d'immunité te sauvent.",
  execute: "Pour finir les cibles affaiblies dans les combats confus.",
};

/** Comment le jouer, selon ses mécaniques. */
const HOW_TO: Partial<Record<Tag, string>> = {
  engage: "N'engage que lorsque ton équipe est à portée en 1-2 secondes et que leurs contrôles sont utilisés.",
  protect: "Reste entre ton carry et leurs assassins ; garde ton contrôle pour celui qui plonge.",
  antidash: "Attends qu'ils utilisent leur dash pour lancer ton contrôle : c'est là qu'ils sont punis.",
  burst: "Cherche la cible isolée ou en fin de contrôle ; repars dès que le combo est passé.",
  dash: "Garde un dash pour sortir : un engage sans retour coûte souvent l'objectif.",
  poke: "Harcèle avant l'objectif, pas pendant : ton rôle est d'affaiblir avant que le combat commence.",
  splitpush: "Pousse quand les adversaires sont visibles ailleurs ; reviens 30 s avant chaque Seigneur.",
  latecarry: "Farm en sécurité, ne meurs pas avant tes 2-3 objets : ton pic arrive plus tard.",
  earlygame: "Joue autour de tes pics de niveau 2 et 4 : force les échanges et les invasions tôt.",
  aoecc: "Place ton contrôle sur 2-3 ennemis groupés plutôt que sur une seule cible.",
  teamfightult: "Garde ton ultime pour le teamfight à 5 autour d'un objectif, pas pour un 1v1.",
  pick: "Joue dans les buissons et la rivière : un pick avant l'objectif vaut un 5v4.",
};

export interface GuideEntry {
  hero: Hero;
  value: number;
  text: string;
}

export interface ChampionGuide {
  lanes: Lane[];
  tier: Tier | null;
  stat: HeroStat | null;
  phase: string;
  strengths: string[];
  weaknesses: string[];
  pickWhen: string[];
  avoidWhen: string[];
  howTo: string[];
  goodAgainst: GuideEntry[];
  badAgainst: GuideEntry[];
  bestWith: GuideEntry[];
  /** Meilleurs partenaires dans le pool de l'autre joueur. */
  partnerBest: GuideEntry[];
  videos: { label: string; url: string }[];
}

const reasonText = (rs: Reason[], positive: boolean) => (rs.filter((r) => (positive ? r.value > 0 : r.value < 0)).sort((a, b) => Math.abs(b.value) - Math.abs(a.value))[0]?.text ?? "").replace(/\.$/, "");

export function championGuide(
  hero: Hero,
  ctx: { heroes: Hero[]; combos: Map<string, string>; matchups?: MatchupDatum[]; tiers?: Record<string, Tier>; stats?: Record<string, HeroStat>; partnerPool?: string[] },
): ChampionGuide {
  const p = hero.profile;
  const tags = p?.tags ?? [];
  const relevant = ctx.heroes.filter((h) => h.slug !== hero.slug && h.profile && !h.incomplete && (!ctx.tiers || ctx.tiers[h.slug]));
  const tierW = (h: Hero) => ({ "S+": 1, S: 0.8, A: 0.6, B: 0.4, C: 0.25, D: 0.1 })[ctx.tiers?.[h.slug] ?? "C"] ?? 0.25;

  // Contre qui / qui le contre : matchups (données mlbb.io si présentes, sinon mécaniques), pondérés par la méta.
  const vs = relevant.map((e) => ({ e, m: matchup(hero, e, ctx.matchups) }));
  const goodAgainst = vs
    .filter((x) => x.m.value > 0.2)
    .sort((a, b) => b.m.value * (0.5 + tierW(b.e)) - a.m.value * (0.5 + tierW(a.e)))
    .slice(0, 6)
    .map((x) => ({ hero: x.e, value: x.m.value, text: reasonText(x.m.reasons, true) }));
  const badAgainst = vs
    .filter((x) => x.m.value < -0.2)
    .sort((a, b) => a.m.value * (0.5 + tierW(a.e)) - b.m.value * (0.5 + tierW(b.e)))
    .slice(0, 6)
    .map((x) => ({ hero: x.e, value: x.m.value, text: reasonText(x.m.reasons, false) }));
  const syn = relevant.map((a) => ({ a, s: synergy(hero, a, ctx.combos, ctx.matchups) }));
  const bestWith = syn
    .filter((x) => x.s.value > 0.2)
    .sort((a, b) => b.s.value * (0.5 + tierW(b.a)) - a.s.value * (0.5 + tierW(a.a)))
    .slice(0, 6)
    .map((x) => ({ hero: x.a, value: x.s.value, text: reasonText(x.s.reasons, true) }));
  const partnerBest = syn
    .filter((x) => ctx.partnerPool?.includes(x.a.slug) && x.s.value > 0)
    .sort((a, b) => b.s.value - a.s.value)
    .slice(0, 3)
    .map((x) => ({ hero: x.a, value: x.s.value, text: reasonText(x.s.reasons, true) }));

  // Forces, faiblesses, phase forte
  const strengths: string[] = [];
  const weaknesses: string[] = [];
  if (p) {
    if (p.cc >= 3) strengths.push("Beaucoup de contrôle");
    if (p.mobility >= 3) strengths.push("Très mobile");
    if (p.durability >= 3) strengths.push("Très résistant");
    if (p.burst >= 3) strengths.push("Gros burst");
    if (p.sustain >= 3) strengths.push("Excellent sustain");
    if (p.engage >= 3) strengths.push("Engage fort");
    if (p.peel >= 3) strengths.push("Protège bien ses alliés");
    if (p.durability <= 1) weaknesses.push("Fragile : craint le burst et les contrôles");
    if (p.mobility <= 0) weaknesses.push("Peu mobile : dépend de son placement");
    if (p.cc <= 0) weaknesses.push("Aucun contrôle : a besoin d'alliés qui en apportent");
    if (p.early <= 1) weaknesses.push("Faible en début de partie");
    if (p.late <= 1) weaknesses.push("Perd en impact en fin de partie");
  }
  const phase = !p ? "—" : p.early >= p.late && p.early >= p.mid ? "Début de partie" : p.late >= p.mid ? "Fin de partie" : "Milieu de partie";

  const pickWhen = tags.map((t) => PICK_WHEN[t]).filter((x): x is string => !!x);
  const howTo = tags.map((t) => HOW_TO[t]).filter((x): x is string => !!x);
  const avoidWhen: string[] = [];
  if (p) {
    if (p.durability <= 1) avoidWhen.push("Contre beaucoup de burst ou de contrôles ciblés, sans tank pour te protéger.");
    if (p.mobility <= 1 && !tags.includes("immune")) avoidWhen.push("Contre plusieurs contrôles de zone : sans mobilité, tu es une cible facile.");
    if (p.early <= 1) avoidWhen.push("Contre une compo qui force le début de partie (invasions, plongées tôt).");
    if (tags.includes("dash")) avoidWhen.push("Contre des anti-dashs (Minsitthar, Khufra, Kaja…) : tes entrées sont punies.");
    if (tags.includes("selfheal") || tags.includes("heal")) avoidWhen.push("Quand l'adversaire a déjà plusieurs réductions de soins.");
  }
  if (badAgainst.length) avoidWhen.push(`Quand ils ont déjà ${badAgainst.slice(0, 3).map((b) => b.hero.name).join(", ")} : choisis-le plutôt après leurs picks.`);

  const lane = (hero.lanes[0] as Lane) ?? null;
  const q = (s: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(s)}`;
  const videos = [
    { label: `Guide de ${hero.name} en français`, url: q(`${hero.name} guide mlbb français`) },
    { label: `Parties de top joueurs (${lane ? LANE_FR[lane] : "toutes lanes"})`, url: q(`${hero.name} top global gameplay mlbb ${lane ? LANE_FR[lane] : ""}`) },
    { label: `${hero.name} en compétition (MPL)`, url: q(`${hero.name} MPL highlights`) },
    { label: `Combos et astuces de ${hero.name}`, url: q(`${hero.name} combo tips tricks mlbb`) },
  ];

  return {
    lanes: hero.lanes as Lane[],
    tier: ctx.tiers?.[hero.slug] ?? null,
    stat: ctx.stats?.[hero.slug] ?? null,
    phase,
    strengths,
    weaknesses,
    pickWhen,
    avoidWhen,
    howTo,
    goodAgainst,
    badAgainst,
    bestWith,
    partnerBest,
    videos,
  };
}
