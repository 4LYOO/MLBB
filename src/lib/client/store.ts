"use client";
/**
 * Données personnelles stockées dans le navigateur (localStorage) : rien n'est envoyé à un serveur.
 * Profil, parties, drafts, favoris, filtres, consultations récentes, builds perso,
 * patchs saisis et paquets de données importés manuellement.
 * Sauvegarde/restauration via un fichier JSON (page Sources & données).
 */
import { useSyncExternalStore } from "react";
import { validatePackage } from "@/lib/data/schema";
import type { Build, Patch } from "@/lib/data/model";
import type { Lane } from "@/lib/domain";

export interface Profile {
  nickname: string | null;
  playerId: string | null;
  server: string | null;
  rank: string | null;
  stars: number | null;
  mainRole: string | null;
  secondRole: string | null;
  favoriteHeroes: string[];
  updatedAt: string | null;
}
export interface Match {
  id: number;
  playedAt: string;
  hero: string;
  role: string | null;
  result: "win" | "loss";
  kills: number;
  deaths: number;
  assists: number;
  durationMin: number | null;
  mvp: boolean;
  rank: string | null;
  notes: string | null;
  entry: string;
  /** Joueur concerné (duo) — facultatif pour les anciennes parties. */
  player?: "moi" | "elle";
  /** Composition de la partie, enregistrée depuis le draft. */
  allies?: string[];
  enemies?: string[];
  /** Identifiant commun aux lignes d'une même partie jouée en duo. */
  gameId?: string | null;
  /** Partie enregistrée sans K/D/A (depuis le draft) : exclue des moyennes de KDA. */
  sansKda?: boolean;
  /** Annotations rapides (ex. « Lane gagnée », « Gagné en late ») : voir config.json → annotations. */
  tags?: string[];
  /** Note de performance affichée par le jeu (lue sur la capture de fin de partie). */
  rating?: number | null;
  /** Date et heure d'enregistrement (sert à découper les sessions de rush). */
  createdAt?: string;
}
export interface SavedDraft {
  id: number;
  name: string;
  mode: string;
  state: unknown;
  summary: unknown;
  createdAt: string;
  updatedAt: string;
}
export interface SavedFilter {
  id: number;
  page: string;
  name: string;
  params: Record<string, string>;
  createdAt: string;
}
export interface LocalPackage {
  id: number;
  addedAt: string;
  label: string;
  data: unknown;
}
/** Joueur du duo : son nom et ses héros maîtrisés, rangés par lane. */
export interface Player {
  id: "moi" | "elle";
  nom: string;
  pool: Record<Lane, string[]>;
  /** Pseudo dans le jeu : sert à retrouver ta ligne sur la capture de fin de partie. */
  pseudo?: string;
  /** Statistiques de héros du profil du jeu, toutes saisons (importées par capture). */
  heroStats?: Record<string, HeroGameStat>;
  /** Statistiques de héros de la saison en cours (capture « Héros favoris », onglet Saison actuelle). */
  heroStatsSaison?: Record<string, HeroGameStat>;
  /** Relevés de l'écran « Statistiques » du jeu (saison / toutes saisons), du plus ancien au plus récent. */
  releves?: ProfileReleve[];
  /** Lanes principales du joueur (servent au mode Solo et aux conseils). */
  lanesPrincipales?: Lane[];
  /** Notes personnelles par héros (fiche champion). */
  notesHeros?: Record<string, string>;
}

/** Séance de tryhard (Salle du temps). */
export interface Seance {
  player: "moi" | "elle";
  lanes: Lane[];
  /** Tous les héros de la séance (toutes lanes confondues). */
  heroes: string[];
  /** Héros entraînés par lane (5 maximum par lane). */
  heroesByLane?: Partial<Record<Lane, string[]>>;
  /** Début de la séance (null = en préparation). */
  startedAt: string | null;
  /** Objectifs cochés (index de la checklist du rôle, par lane). */
  coches?: Record<string, number[]>;
}

export interface HeroGameStat {
  matches: number | null;
  winRate: number | null;
  /** « Puissance de héros » affichée par le jeu. */
  power?: number | null;
  at: string;
}
export interface ProfileReleve {
  at: string;
  scope: "saison" | "total";
  stats: Partial<Record<string, number | null>>;
}

export interface PersonalData {
  version: 1;
  profile: Profile;
  matches: Match[];
  drafts: SavedDraft[];
  favorites: { kind: string; ref: string; createdAt: string }[];
  filters: SavedFilter[];
  recent: { kind: string; ref: string; label: string; at: string }[];
  builds: Build[];
  patches: Patch[];
  packages: LocalPackage[];
  /** Les deux joueurs du duo (pools de héros). */
  players: Player[];
  /** Préférences : mode duo, anti-tilt, dernière bannière anti-tilt masquée. */
  prefs: { duo: boolean; antiTilt: boolean; antiTiltMasqueA?: string | null; etoiles?: { valeur: number; at: string } | null; objectifEtoiles?: number | null; rolesDraft?: Partial<Record<"moi" | "elle", Lane | null>>; skins?: Record<string, string | null>; seance?: Seance | null };
  /** Dernière draft (pour l'aide-mémoire en partie). */
  derniereDraft?: { allies: string[]; enemies: string[]; at: string } | null;
  /** Checklists du coaching, par rôle : cases cochées + réussites cumulées. */
  checklists: Record<string, { coches: number[]; reussites: number[]; parties: number }>;
}

const KEY = "mlbb-companion:v1";
const now = () => new Date().toISOString();
const newId = () => Date.now() * 1000 + Math.floor(Math.random() * 1000);

export const EMPTY: PersonalData = {
  version: 1,
  profile: { nickname: null, playerId: null, server: null, rank: null, stars: null, mainRole: null, secondRole: null, favoriteHeroes: [], updatedAt: null },
  matches: [],
  drafts: [],
  favorites: [],
  filters: [],
  recent: [],
  builds: [],
  patches: [],
  packages: [],
  players: [
    { id: "moi", nom: "Moi", pool: { exp: [], jungle: [], mid: [], roam: [], gold: [] }, lanesPrincipales: ["roam", "exp"] },
    { id: "elle", nom: "Ma conjointe", pool: { exp: [], jungle: [], mid: [], roam: [], gold: [] }, lanesPrincipales: ["mid", "gold"] },
  ],
  prefs: { duo: true, antiTilt: true, antiTiltMasqueA: null, rolesDraft: { moi: null, elle: null } },
  derniereDraft: null,
  checklists: {},
};

let state: PersonalData = EMPTY;
let loaded = false;
const listeners = new Set<() => void>();

function load() {
  if (loaded || typeof window === "undefined") return;
  loaded = true;
  try {
    const raw = localStorage.getItem(KEY);
    if (raw) state = withDefaults(JSON.parse(raw));
  } catch {
    state = EMPTY;
  }
  window.addEventListener("storage", (e) => {
    if (e.key === KEY && e.newValue) {
      state = withDefaults(JSON.parse(e.newValue));
      listeners.forEach((l) => l());
    }
  });
}

/** Complète une sauvegarde ancienne avec les champs ajoutés depuis (joueurs, préférences). */
function withDefaults(d: Partial<PersonalData>): PersonalData {
  const players = EMPTY.players.map((def) => {
    const p = d.players?.find((x) => x.id === def.id);
    return p ? { ...def, ...p, pool: { ...def.pool, ...p.pool } } : def;
  });
  return { ...EMPTY, ...d, players, prefs: { ...EMPTY.prefs, ...(d.prefs ?? {}) }, checklists: d.checklists ?? {} } as PersonalData;
}

/** Pool complet d'un joueur (toutes lanes confondues). */
export const poolOf = (p: Player | undefined) => (p ? [...new Set(Object.values(p.pool).flat())] : []);

export class StorageFullError extends Error {}

function set(next: PersonalData) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
  } catch {
    throw new StorageFullError("Stockage du navigateur plein : supprime d'anciens imports ou exporte une sauvegarde.");
  }
  state = next;
  listeners.forEach((l) => l());
}
const update = (fn: (s: PersonalData) => PersonalData) => {
  load();
  set(fn(state));
};

export function usePersonal(): PersonalData {
  return useSyncExternalStore(
    (l) => {
      load();
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => {
      load();
      return state;
    },
    () => EMPTY,
  );
}

// ------------------------------------------------------------------ actions
export const personal = {
  saveProfile(p: Omit<Profile, "updatedAt">) {
    update((s) => ({ ...s, profile: { ...p, updatedAt: now() } }));
  },
  addMatch(m: Omit<Match, "id">) {
    update((s) => ({ ...s, matches: [{ createdAt: now(), ...m, id: newId() }, ...s.matches].sort((a, b) => b.playedAt.localeCompare(a.playedAt) || b.id - a.id) }));
  },
  deleteMatch(id: number) {
    update((s) => ({ ...s, matches: s.matches.filter((m) => m.id !== id) }));
  },
  saveDraft(d: { id?: number; name: string; mode: string; state: unknown; summary: unknown }): number {
    const id = d.id ?? newId();
    update((s) => {
      const existing = s.drafts.find((x) => x.id === id);
      const rec: SavedDraft = { id, name: d.name, mode: d.mode, state: d.state, summary: d.summary, createdAt: existing?.createdAt ?? now(), updatedAt: now() };
      return { ...s, drafts: [rec, ...s.drafts.filter((x) => x.id !== id)] };
    });
    return id;
  },
  deleteDraft(id: number) {
    update((s) => ({ ...s, drafts: s.drafts.filter((d) => d.id !== id) }));
  },
  toggleFavorite(kind: string, ref: string): boolean {
    load();
    const on = state.favorites.some((f) => f.kind === kind && f.ref === ref);
    update((s) => ({ ...s, favorites: on ? s.favorites.filter((f) => !(f.kind === kind && f.ref === ref)) : [{ kind, ref, createdAt: now() }, ...s.favorites] }));
    return !on;
  },
  saveFilter(page: string, name: string, params: Record<string, string>) {
    update((s) => ({ ...s, filters: [{ id: newId(), page, name, params, createdAt: now() }, ...s.filters] }));
  },
  deleteFilter(id: number) {
    update((s) => ({ ...s, filters: s.filters.filter((f) => f.id !== id) }));
  },
  addRecent(kind: string, ref: string, label: string) {
    update((s) => ({ ...s, recent: [{ kind, ref, label, at: now() }, ...s.recent.filter((r) => !(r.kind === kind && r.ref === ref))].slice(0, 30) }));
  },
  saveBuild(b: { hero: string; title: string; type: string; items: string[] }) {
    update((s) => ({
      ...s,
      builds: [{ id: `u${newId()}`, hero: b.hero, title: b.title, type: b.type, items: b.items, emblem: null, talents: [], spell: null, notes: null, sampleSize: null, sourceId: "manual", capturedAt: now(), isUser: true }, ...s.builds],
    }));
  },
  deleteBuild(id: string) {
    update((s) => ({ ...s, builds: s.builds.filter((b) => b.id !== id) }));
  },
  savePatch(p: { version: string; date: string | null; server: string | null; title: string | null; url: string | null; changes: { targetType: string; target: string; change: string; text: string }[] }) {
    const patch: Patch = { ...p, sourceId: "manual", capturedAt: now(), isUser: true, changes: p.changes.map((c, i) => ({ id: `${p.version}-u${i}`, version: p.version, ...c })) };
    update((s) => ({ ...s, patches: [patch, ...s.patches.filter((x) => x.version !== p.version)] }));
  },
  deletePatch(version: string) {
    update((s) => ({ ...s, patches: s.patches.filter((x) => x.version !== version) }));
  },
  /** Valide puis conserve un paquet de données importé manuellement. */
  addPackage(data: unknown, label: string): { ok: boolean; errors: string[]; counts: Record<string, number> } {
    const v = validatePackage(data);
    if (!v.ok) return { ok: false, errors: v.errors, counts: {} };
    const d = v.data;
    const counts: Record<string, number> = {};
    for (const k of ["heroes", "heroStats", "matchups", "proStats", "items", "builds", "patches"] as const) if (d[k]?.length) counts[k] = d[k]!.length;
    try {
      update((s) => ({ ...s, packages: [...s.packages, { id: newId(), addedAt: now(), label, data: d }] }));
    } catch (e) {
      return { ok: false, errors: [e instanceof Error ? e.message : String(e)], counts: {} };
    }
    return { ok: true, errors: [], counts };
  },
  removePackage(id: number) {
    update((s) => ({ ...s, packages: s.packages.filter((p) => p.id !== id) }));
  },
  exportBackup() {
    load();
    const blob = new Blob([JSON.stringify(state, null, 1)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `mlbb-companion-sauvegarde-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  },
  importBackup(json: string): { ok: boolean; error?: string } {
    try {
      const d = JSON.parse(json);
      if (d?.version !== 1 || !Array.isArray(d.matches)) return { ok: false, error: "Ce fichier n'est pas une sauvegarde MLBB Companion." };
      set(withDefaults(d));
      return { ok: true };
    } catch (e) {
      return { ok: false, error: e instanceof Error ? e.message : String(e) };
    }
  },
  reset() {
    set(EMPTY);
  },
  /** Renomme un joueur du duo. */
  /** Pseudo en jeu d'un joueur (pour lire les captures de fin de partie). */
  setPseudo(id: Player["id"], pseudo: string) {
    update((s) => ({ ...s, players: s.players.map((p) => (p.id === id ? { ...p, pseudo: pseudo.trim().slice(0, 32) } : p)) }));
  },
  /** Enregistre les statistiques de héros lues sur une capture (remplace les anciennes valeurs de ces héros). */
  saveHeroStats(id: Player["id"], rows: { hero: string; matches: number | null; winRate: number | null; power?: number | null }[], scope: "saison" | "total" = "total") {
    const at = now();
    const field = scope === "saison" ? "heroStatsSaison" : "heroStats";
    update((s) => ({
      ...s,
      players: s.players.map((p) => (p.id === id ? { ...p, [field]: { ...(p[field] ?? {}), ...Object.fromEntries(rows.map((r) => [r.hero, { matches: r.matches, winRate: r.winRate, power: r.power ?? null, at }])) } } : p)),
    }));
  },
  /** Ajoute un relevé de l'écran « Statistiques » du jeu (on garde l'historique pour suivre la progression). */
  saveProfileStats(id: Player["id"], scope: "saison" | "total", stats: Partial<Record<string, number | null>>) {
    update((s) => ({ ...s, players: s.players.map((p) => (p.id === id ? { ...p, releves: [...(p.releves ?? []), { at: now(), scope, stats }].slice(-60) } : p)) }));
  },
  deleteProfileStats(id: Player["id"], at: string) {
    update((s) => ({ ...s, players: s.players.map((p) => (p.id === id ? { ...p, releves: (p.releves ?? []).filter((r) => r.at !== at) } : p)) }));
  },
  /** Lanes principales d'un joueur (ordre = priorité). */
  setMainLanes(id: Player["id"], lanes: Lane[]) {
    update((s) => ({ ...s, players: s.players.map((p) => (p.id === id ? { ...p, lanesPrincipales: lanes } : p)) }));
  },
  /** Note personnelle sur un héros (fiche champion). */
  setHeroNote(id: Player["id"], hero: string, text: string) {
    update((s) => ({ ...s, players: s.players.map((p) => (p.id === id ? { ...p, notesHeros: { ...(p.notesHeros ?? {}), [hero]: text.slice(0, 2000) } } : p)) }));
  },
  /** Séance de tryhard : création / modification (null pour l'effacer). */
  setSeance(patch: Partial<Seance> | null) {
    update((s) => ({
      ...s,
      prefs: { ...s.prefs, seance: patch === null ? null : { player: "moi", lanes: [], heroes: [], startedAt: null, ...(s.prefs.seance ?? {}), ...patch } },
    }));
  },
  /** Skin affiché pour un héros (adresse de l'image), ou null pour le portrait par défaut. */
  setSkin(hero: string, url: string | null) {
    update((s) => ({ ...s, prefs: { ...s.prefs, skins: { ...(s.prefs.skins ?? {}), [hero]: url } } }));
  },
  removeHeroStat(id: Player["id"], hero: string, scope: "saison" | "total" = "total") {
    const field = scope === "saison" ? "heroStatsSaison" : "heroStats";
    update((s) => ({ ...s, players: s.players.map((p) => (p.id === id ? { ...p, [field]: Object.fromEntries(Object.entries(p[field] ?? {}).filter(([k]) => k !== hero)) } : p)) }));
  },
  /** Modifie une partie du journal (annotations, note, correction). */
  updateMatch(id: number, patch: Partial<Omit<Match, "id">>) {
    update((s) => ({ ...s, matches: s.matches.map((m) => (m.id === id ? { ...m, ...patch } : m)) }));
  },
  renamePlayer(id: Player["id"], nom: string) {
    update((s) => ({ ...s, players: s.players.map((p) => (p.id === id ? { ...p, nom: nom.slice(0, 24) || p.nom } : p)) }));
  },
  /** Ajoute ou retire un héros du pool d'un joueur pour une lane. */
  togglePool(id: Player["id"], lane: Lane, hero: string) {
    update((s) => ({
      ...s,
      players: s.players.map((p) => {
        if (p.id !== id) return p;
        const list = p.pool[lane] ?? [];
        return { ...p, pool: { ...p.pool, [lane]: list.includes(hero) ? list.filter((x) => x !== hero) : [...list, hero] } };
      }),
    }));
  },
  /** Coche / décoche un point de la checklist d'un rôle. */
  toggleCheck(role: string, i: number) {
    update((s) => {
      const c = s.checklists[role] ?? { coches: [], reussites: [], parties: 0 };
      const coches = c.coches.includes(i) ? c.coches.filter((x) => x !== i) : [...c.coches, i];
      return { ...s, checklists: { ...s.checklists, [role]: { ...c, coches } } };
    });
  },
  /** « Partie terminée » : ajoute les points cochés aux réussites, puis décoche tout. */
  validerPartie(role: string, nbPoints: number) {
    update((s) => {
      const c = s.checklists[role] ?? { coches: [], reussites: [], parties: 0 };
      const reussites = Array.from({ length: nbPoints }, (_, i) => (c.reussites[i] ?? 0) + (c.coches.includes(i) ? 1 : 0));
      return { ...s, checklists: { ...s.checklists, [role]: { coches: [], reussites, parties: c.parties + 1 } } };
    });
  },
  /** Total d'étoiles actuel saisi à la main (point de départ de l'estimation). */
  setEtoiles(valeur: number | null, objectif?: number | null) {
    update((s) => ({ ...s, prefs: { ...s.prefs, etoiles: valeur == null ? null : { valeur, at: now() }, objectifEtoiles: objectif ?? s.prefs.objectifEtoiles ?? null } }));
  },
  /** Rôle choisi pour la draft (toi / ta conjointe) ; null = pas de rôle fixé. */
  setRoleDraft(id: "moi" | "elle", lane: Lane | null) {
    update((s) => ({ ...s, prefs: { ...s.prefs, rolesDraft: { ...(s.prefs.rolesDraft ?? {}), [id]: lane } } }));
  },
  /** Mémorise la dernière draft (compo alliée et ennemie). */
  setDerniereDraft(allies: string[], enemies: string[]) {
    load();
    const d = state.derniereDraft;
    if (d && d.allies.join() === allies.join() && d.enemies.join() === enemies.join()) return;
    update((s) => ({ ...s, derniereDraft: { allies, enemies, at: now() } }));
  },
  setPref<K extends keyof PersonalData["prefs"]>(key: K, value: PersonalData["prefs"][K]) {
    update((s) => ({ ...s, prefs: { ...s.prefs, [key]: value } }));
  },
};
