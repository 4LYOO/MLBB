/**
 * Vérification des builds et emblèmes, héros par héros.
 *   npm run data:verify-builds   (après « npm run data:publish »)
 * Compare, pour chaque héros :
 *   - le build de l'appli (modèle par archétype) et le build mis en avant par la communauté mlbb.io ;
 *   - la cohérence de ce build avec les dégâts du héros (objets physiques sur un mage, etc.) ;
 *   - l'emblème de l'appli et l'emblème le plus utilisé sur mlbb.io (avec la taille de l'échantillon).
 * Écrit le rapport dans docs/VERIFICATION-BUILDS.md.
 */
import fs from "node:fs";
import path from "node:path";
import { buildModel } from "../src/lib/data/model";
import { EMBLEM_BY_ARCHETYPE, archetypeOf, checkBuild, editorialVariants } from "../src/lib/engine/builds";
import { EDITORIAL_EMBLEMS, talentFr } from "../src/data/reference/items";

const pub = JSON.parse(fs.readFileSync(path.join("public", "data", "published.json"), "utf8"));
const model = buildModel({ packages: pub.packages });
const item = (s: string) => model.items.find((i) => i.slug === s);
const emblemFr = (s: string | null | undefined) => EDITORIAL_EMBLEMS.find((e) => e.slug === s || e.name.toLowerCase() === String(s).toLowerCase())?.nameFr ?? s ?? "—";
const names = (slugs: string[]) => slugs.map((s) => item(s)?.name ?? s).join(", ");

let nOk = 0, nBad = 0, nNone = 0, nEmbSame = 0, nEmbDiff = 0, nEmbWeak = 0;
const rows: string[] = [];
const fixes: string[] = [];
for (const h of [...model.heroes].sort((a, b) => a.name.localeCompare(b.name))) {
  if (!h.profile) continue;
  const app = editorialVariants(h)[0]?.items ?? [];
  const io = model.builds.find((b) => b.hero === h.slug && b.sourceId === "mlbbio");
  const check = io ? checkBuild(h, io.items.map((s) => ({ slug: s, name: item(s)?.name ?? s, stats: item(s)?.stats ?? null }))) : null;
  const common = io ? io.items.filter((s) => app.includes(s)).length : 0;
  const votes = io?.notes?.match(/(\d+) vote\(s\) positif/)?.[1] ?? "?";
  let buildVerdict: string;
  if (!io) (nNone++, (buildVerdict = "Pas de build mlbb.io : build de l'appli conservé"));
  else if (check!.ok) (nOk++, (buildVerdict = "✅ Build mlbb.io cohérent : utilisé comme base"));
  else (nBad++, (buildVerdict = `⚠️ Build mlbb.io incohérent (${check!.offending.join(", ")}) : build de l'appli conservé`));

  const ec = model.details.get(h.slug)?.extras?.emblemConsensus;
  const appEmb = EMBLEM_BY_ARCHETYPE[archetypeOf(h)].emblem;
  const ioEmb = ec?.main?.name?.toLowerCase() ?? null;
  const strong = !!ec?.main && (ec.sampleSize ?? 0) >= 5 && (ec.main.share ?? 0) >= 0.4;
  let embVerdict: string;
  if (!ioEmb) embVerdict = "—";
  else if (ioEmb === appEmb) (nEmbSame++, (embVerdict = "✅ identique"));
  else if (strong) (nEmbDiff++, (embVerdict = `🔁 mlbb.io retenu (${emblemFr(ioEmb)})`), fixes.push(`- **${h.name}** : emblème ${emblemFr(appEmb)} → ${emblemFr(ioEmb)} (${ec!.main!.count}/${ec!.sampleSize} builds)`));
  else (nEmbWeak++, (embVerdict = "échantillon faible : à vérifier"));

  rows.push(
    `| ${h.name} | ${names(app)} | ${io ? `${names(io.items)} (${votes} vote·s)` : "—"} | ${common}/6 | ${buildVerdict} | ${emblemFr(appEmb)} | ${ec?.main ? `${emblemFr(ioEmb)} ${ec.main.count}/${ec.sampleSize}${ec.talents?.length ? ` · ${ec.talents.map((t) => talentFr(t.name)).join(", ")}` : ""}` : "—"} | ${embVerdict} |`,
  );
}

const date = new Date().toISOString().slice(0, 10);
const md = `# Vérification des builds et emblèmes (${date})

Rapport généré par \`npm run data:verify-builds\` à partir de la synchro mlbb.io du jour.
mlbb.io publie, pour chaque héros, **un** build mis en avant par sa communauté (avec ses votes) et l'**emblème le plus utilisé**
dans les builds de la communauté (avec l'échantillon). Ce ne sont pas des statistiques de victoire : l'appli les vérifie
(cohérence avec les dégâts du héros, taille de l'échantillon) avant de s'en servir.

## Résumé

- Builds mlbb.io **cohérents** (utilisés comme base dans la fiche d'avant-partie et les builds) : **${nOk}**
- Builds mlbb.io **incohérents** (ex. objets physiques sur un mage) → build de l'appli conservé : **${nBad}**
- Héros sans build mlbb.io : **${nNone}**
- Emblème identique à celui de l'appli : **${nEmbSame}** · différent avec un échantillon solide (mlbb.io retenu) : **${nEmbDiff}** · échantillon trop faible : **${nEmbWeak}**

## Emblèmes corrigés d'après mlbb.io

${fixes.join("\n") || "Aucun."}

## Détail par héros

| Héros | Build de l'appli (archétype) | Build mlbb.io (votes) | Objets communs | Verdict build | Emblème appli | Emblème mlbb.io (part · talents) | Verdict emblème |
| --- | --- | --- | --- | --- | --- | --- | --- |
${rows.join("\n")}
`;
fs.writeFileSync(path.join("docs", "VERIFICATION-BUILDS.md"), md);
console.log(`✔ docs/VERIFICATION-BUILDS.md : ${nOk} cohérents, ${nBad} incohérents, ${nNone} sans build ; emblèmes ${nEmbSame} identiques, ${nEmbDiff} corrigés, ${nEmbWeak} faibles`);
