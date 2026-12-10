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
