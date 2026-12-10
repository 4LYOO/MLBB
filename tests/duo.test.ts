import { describe, expect, it } from "vitest";
import { editorialHeroes, comboMap } from "@/lib/engine/editorial";
import { duoCombos, heroesToLearn } from "@/lib/engine/duo";

const heroes = editorialHeroes();
const combos = comboMap();

describe("combos du duo", () => {
  const pools = { moi: { jungle: ["ling", "fanny"], exp: ["yu-zhong"] }, elle: { roam: ["tigreal", "atlas"], mid: ["odette"] } };
  it("propose des paires dans deux lanes différentes, avec plan, ordre de pick et bans", () => {
    const r = duoCombos({ heroes, pools, combos });
    expect(r.length).toBeGreaterThan(0);
    for (const c of r) {
      expect(c.laneMoi).not.toBe(c.laneElle);
      expect(c.plan.length).toBeGreaterThan(0);
      expect(c.pickText).toMatch(/en premier/);
    }
    // triées du meilleur au moins bon score
    for (let i = 1; i < r.length; i++) expect(r[i - 1].score).toBeGreaterThanOrEqual(r[i].score);
  });
  it("met en avant un combo d'ultimes connu", () => {
    const r = duoCombos({ heroes, pools: { moi: { roam: ["tigreal"] }, elle: { mid: ["odette"] } }, combos });
    expect(r[0].ultCombo).toMatch(/Odette/);
  });
  it("suggère des héros à apprendre hors des pools, forts dans la méta", () => {
    const tiers = Object.fromEntries(heroes.map((h) => [h.slug, "S" as const]));
    const s = heroesToLearn({ heroes, pools, combos, tiers });
    expect(s.length).toBeGreaterThan(0);
    for (const x of s) expect(Object.values(pools[x.who]).flat()).not.toContain(x.hero.slug);
  });
});
