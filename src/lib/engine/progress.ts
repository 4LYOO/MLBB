/**
 * PLAN DE PROGRESSION — objectifs concrets tirés de TES chiffres :
 * relevés du profil du jeu, stats de héros de la saison, pools, annotations des parties.
 * Chaque objectif dit pourquoi il est proposé.
 */
import { LANE_FR, type Lane } from "@/lib/domain";
import { tagStats, type RushMatch } from "./rush";

export interface Goal {
  titre: string;
  detail: string;
  lien?: string;
}

const TAG_ADVICE: Record<string, { titre: string; lien: (l: Lane) => string; detail: string }> = {
  "early-detruit": { titre: "Solidifier ton début de partie", lien: (l) => `/coaching/${l}`, detail: "Relis la section « Early game » de ton rôle et joue tes 5 prochaines parties en cherchant à ne pas mourir avant 5 minutes." },
  "lane-perdue": { titre: "Gagner ta lane plus souvent", lien: (l) => `/coaching/${l}`, detail: "Joue autour des pics de niveau 2 et 4, et choisis un héros fort en début de partie quand le matchup est difficile." },
  throw: { titre: "Arrêter de perdre tes avances", lien: () => "/aide", detail: "En fin de partie : combats seulement avec vision et un objectif à la clé. Garde l'aide-mémoire ouvert pendant la partie." },
  "moi-tilt": { titre: "Gérer le tilt", lien: () => "/profil", detail: "Après 2 défaites d'affilée, fais une pause : l'alerte anti-tilt de l'onglet Stats est là pour ça." },
  "mauvais-teamfights": { titre: "Mieux jouer les teamfights", lien: (l) => `/coaching/${l}`, detail: "Attends l'engage et les contrôles adverses avant d'entrer ; vise la cible prioritaire de ton rôle." },
  "draft-perdue": { titre: "Mieux drafter", lien: () => "/draft", detail: "Utilise les bans conseillés et le premier pick « sûr » du Draft ; garde tes héros faciles à contrer pour la fin." },
};

export function progressPlan(input: {
  mains: Lane[];
  pool: Partial<Record<Lane, string[]>>;
  heroName: (s: string) => string;
  season?: Record<string, { matches: number | null; winRate: number | null }>;
  lastSeason?: { parties?: number | null; winRate?: number | null; mvp?: number | null } | null;
  matches: (RushMatch & { tags?: string[] })[];
  suggestions: Partial<Record<Lane, string[]>>;
}): Goal[] {
  const goals: Goal[] = [];
  const main = input.mains[0] ?? "roam";

  // 1. Objectif de taux de victoire de la saison
  const wr = input.lastSeason?.winRate;
  if (wr != null && input.lastSeason?.parties) {
    const target = Math.min(70, Math.ceil(wr + (wr < 55 ? 3 : 2)));
    goals.push({ titre: `Saison : viser ${target} % de victoires`, detail: `Tu es à ${wr.toFixed(1).replace(".", ",")} % sur ${input.lastSeason.parties} parties. Le plus court chemin : jouer surtout tes héros les plus rentables (ci-dessous) et éviter ceux qui te coûtent des étoiles.` });
  }

  // 2. Héros rentables / à mettre en pause (saison, au moins 8 parties)
  const heroes = Object.entries(input.season ?? {}).filter(([, s]) => (s.matches ?? 0) >= 8 && s.winRate != null);
  const best = heroes.filter(([, s]) => s.winRate! >= 55).sort((a, b) => b[1].winRate! - a[1].winRate!).slice(0, 3);
  const worst = heroes.filter(([, s]) => s.winRate! < 48).sort((a, b) => a[1].winRate! - b[1].winRate!).slice(0, 2);
  if (best.length) goals.push({ titre: `Priorité en classé : ${best.map(([h]) => input.heroName(h)).join(", ")}`, detail: best.map(([h, s]) => `${input.heroName(h)} ${Math.round(s.winRate!)} % sur ${s.matches} parties`).join(" · ") + ". Demande-les en pré-draft." });
  for (const [h, s] of worst) goals.push({ titre: `Mettre ${input.heroName(h)} en pause en classé`, detail: `${Math.round(s.winRate!)} % sur ${s.matches} parties cette saison : entraîne-le en partie classique (ouvre sa fiche pour ses counters et son build) avant de le rejouer en classé.` });

  // 3. Pool trop court dans une lane principale
  for (const l of input.mains) {
    const n = (input.pool[l] ?? []).length;
    if (n < 2) {
      const sug = (input.suggestions[l] ?? []).slice(0, 3).map(input.heroName).join(", ");
      goals.push({ titre: `Avoir au moins 2 héros en ${LANE_FR[l]}`, detail: `Tu en as ${n}. Avec un seul héros, un ban ou un pick adverse te prive de ton rôle.${sug ? ` Pistes fortes du moment : ${sug}.` : ""}` });
    }
  }

  // 4. Tendance négative dans les annotations
  const neg = tagStats(input.matches)
    .filter((t) => TAG_ADVICE[t.tag.id] && t.games >= 2)
    .sort((a, b) => b.games - a.games)[0];
  if (neg) {
    const a = TAG_ADVICE[neg.tag.id];
    goals.push({ titre: a.titre, detail: `« ${neg.tag.texte} » noté sur ${neg.games} partie(s) (${Math.round(neg.winRate)} % de victoires). ${a.detail}`, lien: a.lien(main) });
  }

  // 5. Routine de progression
  goals.push({ titre: `Checklist ${LANE_FR[main]} sur 5 parties`, detail: "Coche ce que tu réussis après chaque partie : la page de coaching compte tes réussites et montre ce qui reste à travailler.", lien: `/coaching/${main}` });
  return goals.slice(0, 6);
}
