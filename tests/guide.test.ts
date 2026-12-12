import { describe, expect, it } from "vitest";
import { comboMap, editorialHeroes } from "@/lib/engine/editorial";
import { championGuide } from "@/lib/engine/guide";

const heroes = editorialHeroes();
describe("fiche champion", () => {
  it("donne situations, matchups, synergies et vidéos pour un héros", () => {
    const tigreal = heroes.find((h) => h.slug === "tigreal")!;
    const g = championGuide(tigreal, { heroes, combos: comboMap(), partnerPool: ["odette"] });
    expect(g.pickWhen.length).toBeGreaterThan(0);
    expect(g.goodAgainst.length + g.badAgainst.length).toBeGreaterThan(0);
    expect(g.bestWith.length).toBeGreaterThan(0);
    expect(g.partnerBest[0]?.hero.slug).toBe("odette");
    expect(g.videos[0].url).toMatch(/^https:\/\/www\.youtube\.com\/results\?search_query=/);
  });
});

import { progressPlan } from "@/lib/engine/progress";
describe("plan de progression", () => {
  it("propose des objectifs à partir des vrais chiffres", () => {
    const goals = progressPlan({
      mains: ["roam", "exp"],
      pool: { roam: ["marcel", "belerick"], exp: [] },
      heroName: (s) => s,
      season: { marcel: { matches: 47, winRate: 63.8 }, gatotkaca: { matches: 10, winRate: 40 } },
      lastSeason: { parties: 105, winRate: 60, mvp: 25 },
      matches: [],
      suggestions: { exp: ["masha", "argus"] },
    });
    const titres = goals.map((g) => g.titre).join(" | ");
    expect(titres).toMatch(/viser 62 %/);
    expect(titres).toMatch(/Priorité en classé : marcel/);
    expect(titres).toMatch(/gatotkaca en pause/);
    expect(titres).toMatch(/2 héros en EXP Lane/);
  });
});

import { rankTrained, spikeAdvice } from "@/lib/engine/seance";
describe("salle du temps", () => {
  const all = editorialHeroes();
  const h = (s: string) => all.find((x) => x.slug === s)!;
  it("classe les héros entraînés face à la compo adverse, avec raisons", () => {
    const r = rankTrained([h("arlott"), h("yu-zhong"), h("paquito")], { enemies: [h("fanny"), h("ling"), h("estes")], allies: [h("tigreal")], combos: comboMap() });
    expect(r).toHaveLength(3);
    for (let i = 1; i < r.length; i++) expect(r[i - 1].score).toBeGreaterThanOrEqual(r[i].score);
    expect(r.some((x) => x.pour.length + x.contre.length > 0)).toBe(true);
  });
  it("donne un conseil de pic de puissance", () => {
    expect(spikeAdvice(h("yu-zhong"), "late") ?? spikeAdvice(h("yu-zhong"), "early")).toBeTruthy();
  });
});

import { duelPlan, laneDuels, masteryChallenges, heroesByLane } from "@/lib/engine/seance";
describe("salle du temps v2", () => {
  const all = editorialHeroes();
  const h = (s: string) => all.find((x) => x.slug === s)!;
  it("duels de lane et plan face à l'adversaire direct", () => {
    const d = laneDuels(h("yu-zhong"), "exp", { heroes: all });
    expect(d.gagne.length + d.perd.length).toBeGreaterThan(0);
    for (const x of [...d.gagne, ...d.perd]) expect(x.hero.lanes).toContain("exp");
    expect(duelPlan(h("yu-zhong"), h("arlott")).length).toBeGreaterThan(1);
  });
  it("défis de maîtrise mesurés", () => {
    const c = masteryChallenges({ matches: 47, winRate: 63.8 }, [{ result: "win", tags: ["lane-gagnee"] }]);
    expect(c.filter((x) => x.fait).map((x) => x.titre)).toEqual(["20 parties cette saison", "55 % de victoires sur 20 parties"]);
  });
  it("répartit les anciennes séances par lane", () => {
    const r = heroesByLane({ lanes: ["exp", "roam"], heroes: ["yu-zhong", "tigreal"] }, (s) => h(s).lanes);
    expect(r).toEqual({ exp: ["yu-zhong"], roam: ["tigreal"] });
  });
});
