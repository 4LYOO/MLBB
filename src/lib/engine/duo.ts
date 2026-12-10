/**
 * COMBOS DU DUO — à partir de VOS héros (pools par lane de l'onglet Duo).
 *
 * Pour chaque paire (un héros à toi, un héros à ta conjointe, dans deux lanes différentes) :
 *   - synergie (combos d'ultimes connus, données de synergie mlbb.io, règles de mécaniques) ;
 *   - entente des deux lanes (jungle + roam, jungle + EXP… : certaines lanes jouent beaucoup ensemble) ;
 *   - force dans la méta (tier calculé sur les stats Mythical Glory+) ;
 *   - vos résultats ensemble (journal), s'il y en a assez.
 * On en tire : un score, un plan de jeu expliqué, l'ordre de pick (qui prend en premier et pourquoi),
 * les héros adverses à bannir, et des héros « à apprendre » qui iraient très bien avec vos mains.
 * Tout est déterministe et expliqué ; ce sont des conseils, pas des certitudes.
 */
import { LANE_FR, type Hero, type HeroStat, type Lane, type Tier } from "@/lib/domain";
import { hardCounters, synergy, COMBO_KEY, type MatchupDatum, type Reason } from "./draft";
import { tierValue } from "./tier";

type Pool = Partial<Record<Lane, string[]>>;
type Who = "moi" | "elle";

/** Entente entre deux lanes : bonus de score et explication. */
const LANE_DUO: Record<string, { bonus: number; texte: string }> = {
  "jungle+roam": { bonus: 10, texte: "Le duo le plus fort en rush : le roam prend la vision et engage, le jungler suit pour les ganks, la Tortue et le Seigneur." },
  "exp+jungle": { bonus: 8, texte: "Contrôle de la Tortue : l'EXP pousse sa vague, le jungler arrive avec Châtiment ; vous gagnez le côté Tortue de la carte." },
  "jungle+mid": { bonus: 8, texte: "Rotations rapides : le mid pousse puis accompagne les invasions et chaque Tortue avec le jungler." },
  "gold+roam": { bonus: 7, texte: "Lane protégée : le roam assure les pics de niveau 2 et 4 du tireur puis la première tour." },
  "mid+roam": { bonus: 7, texte: "Contrôle de la rivière : vision et rotations à deux avant chaque objectif." },
  "gold+jungle": { bonus: 6, texte: "Le jungler ganke la Gold Lane quand la vague est poussée : idéal pour faire grandir un tireur." },
  "exp+roam": { bonus: 5, texte: "Pression côté Tortue : le roam rejoint l'EXP aux pics de niveau, puis tourne avec le jungler." },
  "exp+mid": { bonus: 3, texte: "Lanes peu liées en début de partie : retrouvez-vous sur la Tortue et les teamfights du milieu de partie." },
  "gold+mid": { bonus: 3, texte: "Lanes peu liées en début de partie : le mid peut aider la Gold Lane entre deux vagues." },
  "exp+gold": { bonus: 2, texte: "Lanes opposées : vous jouerez surtout ensemble à partir des teamfights du milieu de partie." },
};
const laneKey = (a: Lane, b: Lane) => [a, b].sort().join("+");

export interface DuoCombo {
  moi: Hero;
  elle: Hero;
  laneMoi: Lane;
  laneElle: Lane;
  score: number;
  synergy: number;
  reasons: Reason[];
  tierMoi: Tier | null;
  tierElle: Tier | null;
  /** Plan de jeu en quelques points. */
  plan: string[];
  /** Qui pick en premier et pourquoi. */
  pickFirst: Who;
  pickText: string;
  /** Héros adverses qui gênent le plus ce duo : à bannir en priorité. */
  bans: Hero[];
  /** Vos résultats avec cette paire (journal). */
  record: { games: number; wins: number } | null;
  /** Combo d'ultimes connu (data/heroes.json → combos). */
  ultCombo: string | null;
}

export interface DuoInput {
  heroes: Hero[];
  pools: Record<Who, Pool>;
  combos: Map<string, string>;
  matchups?: MatchupDatum[];
  tiers?: Record<string, Tier>;
  stats?: Record<string, HeroStat>;
  /** Vos parties ensemble : clé « moi+elle » (slugs). */
  records?: Record<string, { games: number; wins: number }>;
}

/** Héros d'un pool avec leur lane. */
const entries = (pool: Pool, idx: Map<string, Hero>) =>
  (Object.entries(pool) as [Lane, string[]][]).flatMap(([lane, slugs]) => (slugs ?? []).map((s) => ({ hero: idx.get(s), lane }))).filter((x): x is { hero: Hero; lane: Lane } => !!x.hero && !!x.hero.profile);

/** « Disputé » : pick + ban rate (centile parmi tous les héros). */
function contestOf(stats: Record<string, HeroStat> | undefined) {
  const list = Object.values(stats ?? {}).map((s) => ({ slug: s.slug, v: s.pickRate + s.banRate })).sort((a, b) => a.v - b.v);
  return new Map(list.map((x, i) => [x.slug, { pct: list.length > 1 ? i / (list.length - 1) : 0.5, v: x.v }]));
}

function scorePair(a: Hero, b: Hero, la: Lane, lb: Lane, inp: DuoInput) {
  const syn = synergy(a, b, inp.combos, inp.matchups);
  const lane = LANE_DUO[laneKey(la, lb)] ?? { bonus: 0, texte: "" };
  const meta = (tierValue(inp.tiers?.[a.slug]) + tierValue(inp.tiers?.[b.slug])) / 2;
  const rec = inp.records?.[`${a.slug}+${b.slug}`] ?? null;
  const recBonus = rec && rec.games >= 3 ? ((rec.wins / rec.games) * 100 - 50) / 5 : 0;
  const score = Math.round(Math.max(0, Math.min(100, 50 + syn.value * 25 + lane.bonus + meta * 10 + recBonus)));
  return { syn, lane, rec, score };
}

export function duoCombos(inp: DuoInput, limit = 6): DuoCombo[] {
  const idx = new Map(inp.heroes.map((h) => [h.slug, h]));
  const mine = entries(inp.pools.moi, idx);
  const hers = entries(inp.pools.elle, idx);
  const counters = hardCounters(inp.heroes, inp.matchups);
  const contest = contestOf(inp.stats);
  const out: DuoCombo[] = [];

  for (const m of mine)
    for (const e of hers) {
      if (m.hero.slug === e.hero.slug || m.lane === e.lane) continue;
      const { syn, lane, rec, score } = scorePair(m.hero, e.hero, m.lane, e.lane, inp);
      const ult = inp.combos.get(COMBO_KEY(m.hero.slug, e.hero.slug)) ?? null;

      // Plan de jeu : entente des lanes, combo, meilleure raison de synergie, pic de puissance commun.
      const plan: string[] = [];
      if (lane.texte) plan.push(lane.texte);
      if (ult) plan.push(`Combo à travailler : ${ult}`);
      const best = syn.reasons.filter((r) => r.value > 0 && r.text !== ult).sort((x, y) => y.value - x.value)[0];
      if (best) plan.push(best.text);
      const pm = m.hero.profile!;
      const pe = e.hero.profile!;
      if (pm.early >= 2 && pe.early >= 2) plan.push("Duo fort tôt : forcez la première Tortue et les invasions, finissez avant 15 minutes.");
      else if (pm.late >= 2 && pe.late >= 2) plan.push("Duo qui monte en puissance : jouez sûr en début de partie et prenez les combats autour du Seigneur.");
      else if (pm.early >= 2 || pe.early >= 2) plan.push(`${pm.early >= pe.early ? m.hero.name : e.hero.name} porte le début de partie, ${pm.late >= pe.late ? m.hero.name : e.hero.name} la fin : protégez votre avance plutôt que de forcer.`);

      // Ordre de pick : le héros le plus disputé et le moins contrable en premier.
      const risk = (h: Hero) => (counters.get(h.slug) ?? []).length;
      const pri = (h: Hero) => (contest.get(h.slug)?.pct ?? 0.5) * 2 - Math.min(1, risk(h) / 5) + (h.lanes.length >= 2 ? 0.3 : 0);
      const firstIsMe = pri(m.hero) >= pri(e.hero);
      const [f, s] = firstIsMe ? [m.hero, e.hero] : [e.hero, m.hero];
      const why = (h: Hero, first: boolean) => {
        const c = contest.get(h.slug);
        const cs = (counters.get(h.slug) ?? []).slice(0, 2).map((x) => idx.get(x)?.name ?? x);
        if (first)
          return c && c.v >= 20
            ? `très disputé (pick + ban ${Math.round(c.v)} %) : prenez-le avant qu'il soit banni ou pris`
            : c && c.pct >= 0.7
              ? `plus disputé que l'autre (pick + ban ${Math.round(c.v)} %)`
              : risk(h) <= 2
                ? "peu de counters : se prend sans risque à l'aveugle"
                : "le plus sûr des deux à montrer tôt";
        return risk(h) >= 4 ? `facile à contrer (${cs.join(", ")}…) : attendez de voir leur compo` : h.lanes.length >= 2 ? "flex : il cache votre plan, gardez-le pour la fin" : "se prend une fois votre premier pick sécurisé";
      };
      const pickText = `${f.name} en premier (${why(f, true)}). ${s.name} ensuite (${why(s, false)}).`;

      // Bans : héros qui contrent les deux, sinon les plus gênants pour l'un des deux.
      const cm = new Set(counters.get(m.hero.slug) ?? []);
      const ce = counters.get(e.hero.slug) ?? [];
      const both = ce.filter((x) => cm.has(x));
      const rest = [...cm, ...ce].filter((x) => !both.includes(x)).sort((x, y) => tierValue(inp.tiers?.[y]) - tierValue(inp.tiers?.[x]));
      const bans = [...both, ...rest].slice(0, 3).map((x) => idx.get(x)).filter((h): h is Hero => !!h);

      out.push({
        moi: m.hero,
        elle: e.hero,
        laneMoi: m.lane,
        laneElle: e.lane,
        score,
        synergy: syn.value,
        reasons: syn.reasons,
        tierMoi: inp.tiers?.[m.hero.slug] ?? null,
        tierElle: inp.tiers?.[e.hero.slug] ?? null,
        plan: plan.slice(0, 4),
        pickFirst: firstIsMe ? "moi" : "elle",
        pickText,
        bans,
        record: rec,
        ultCombo: ult,
      });
    }
  return out.sort((x, y) => y.score - x.score).slice(0, limit);
}

export interface LearnSuggestion {
  who: Who;
  hero: Hero;
  lane: Lane;
  partner: Hero;
  partnerLane: Lane;
  score: number;
  why: string;
}

/**
 * Héros à apprendre : pour chaque joueur, des héros forts dans la méta (tier S+ à A) qui iraient
 * très bien avec un héros que l'AUTRE joue déjà, dans une lane qui s'entend bien avec la sienne.
 */
export function heroesToLearn(inp: DuoInput, perPlayer = 3): LearnSuggestion[] {
  const idx = new Map(inp.heroes.map((h) => [h.slug, h]));
  const out: LearnSuggestion[] = [];
  for (const who of ["moi", "elle"] as const) {
    const other = who === "moi" ? "elle" : "moi";
    const partners = entries(inp.pools[other], idx);
    const own = new Set(Object.values(inp.pools[who]).flat());
    const takenLanes = new Set(Object.keys(inp.pools[who]).filter((l) => (inp.pools[who][l as Lane] ?? []).length));
    const cands: LearnSuggestion[] = [];
    for (const h of inp.heroes) {
      if (!h.profile || own.has(h.slug) || tierValue(inp.tiers?.[h.slug]) < 0.2) continue;
      for (const lane of h.lanes as Lane[]) {
        // Priorité aux lanes que le joueur joue déjà (sinon toutes).
        if (takenLanes.size && !takenLanes.has(lane)) continue;
        for (const p of partners) {
          if (p.lane === lane || p.hero.slug === h.slug) continue;
          const { syn, lane: lp, score } = scorePair(who === "moi" ? h : p.hero, who === "moi" ? p.hero : h, who === "moi" ? lane : p.lane, who === "moi" ? p.lane : lane, inp);
          const best = syn.reasons.filter((r) => r.value > 0).sort((a, b) => b.value - a.value)[0];
          cands.push({
            who,
            hero: h,
            lane,
            partner: p.hero,
            partnerLane: p.lane,
            score,
            why: [`Tier ${inp.tiers?.[h.slug]} en Mythical Glory+`, best?.text, lp.texte ? `${LANE_FR[lane]} + ${LANE_FR[p.lane]} : ${lp.texte.charAt(0).toLowerCase()}${lp.texte.slice(1)}` : null].filter(Boolean).join(" · "),
          });
        }
      }
    }
    const seen = new Set<string>();
    out.push(
      ...cands
        .sort((a, b) => b.score - a.score)
        .filter((c) => (seen.has(c.hero.slug) ? false : (seen.add(c.hero.slug), true)))
        .slice(0, perPlayer),
    );
  }
  return out;
}
