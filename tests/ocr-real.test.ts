/** Lecteurs réglés sur de VRAIES captures du jeu (texte obtenu par l'OCR de l'appli). */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { guessScope, parseFavoriteHeroes, parseProfileStats } from "@/lib/engine/ocr";
import { editorialHeroes } from "@/lib/engine/editorial";

const fx = (f: string) => fs.readFileSync(path.join(__dirname, "fixtures", "ocr", f), "utf8");
const heroes = editorialHeroes().map((h) => ({ slug: h.slug, name: h.name }));

describe("capture « Héros favoris »", () => {
  it("toutes les saisons : Cici, Belerick, Kalea (les cartes coupées sont ignorées)", () => {
    const r = parseFavoriteHeroes(fx("fav-all.txt"), heroes);
    expect(r).toEqual([
      { hero: "cici", matches: 480, winRate: 54, power: 3599 },
      { hero: "belerick", matches: 350, winRate: 53.1, power: 4323 },
      { hero: "kalea", matches: 225, winRate: 51.1, power: 2052 },
    ]);
    expect(guessScope(fx("fav-all.txt"))).toBe("total");
  });
  it("saison actuelle : Marcel, Belerick, Gatotkaca", () => {
    const r = parseFavoriteHeroes(fx("fav-season.txt"), heroes);
    expect(r).toEqual([
      { hero: "marcel", matches: 47, winRate: 63.8, power: 2186 },
      { hero: "belerick", matches: 14, winRate: 78.6, power: 1499 },
      { hero: "gatotkaca", matches: 7, winRate: 42.9, power: 1461 },
    ]);
    expect(guessScope(fx("fav-season.txt"))).toBe("saison");
  });
});

describe("capture « Statistiques »", () => {
  it("saison actuelle", () => {
    expect(parseProfileStats(fx("stats-season.txt"))).toEqual({
      parties: 105, winRate: 60, mvp: 25, legendaire: 0, sauvage: 0, maniaque: 2, tripleMeurtre: 4, doubleMeurtre: 14, mvpPerdant: 11,
      eliminationsMax: 14, assistancesMax: 31, serieMax: 5, sangPur: 12, degatsMinMax: 6315, degatsSubisMinMax: 18409, orMinMax: 829,
    });
    expect(guessScope(fx("stats-season.txt"))).toBe("saison");
  });
  it("toutes saisons", () => {
    expect(parseProfileStats(fx("stats-all.txt"))).toMatchObject({ parties: 3039, winRate: 51.37, mvp: 273, legendaire: 110, doubleMeurtre: 1132, degatsMinMax: 12466, degatsSubisMinMax: 33163, orMinMax: 1129 });
    expect(guessScope(fx("stats-all.txt"))).toBe("total");
  });
});
