"use client";
import Link from "next/link";
import { Suspense } from "react";
import { AVerifier, Card, HeroAvatar, Notice, PageHeader, Provenance, RoleBadge } from "@/components/ui";
import { LinkTabs } from "@/components/filters/LinkTabs";
import { ItemRow } from "@/components/hero/ItemRow";
import { BuildLab } from "@/components/builds/BuildLab";
import { bestEmblem } from "@/lib/data/views";
import { catalogOf } from "@/lib/data/model";
import { useData } from "@/lib/client/data";
import { useRouter, useSearchParams } from "next/navigation";
import { DataGate } from "./Loading";
import { ARCHETYPE_FR, EMBLEM_BY_ARCHETYPE, archetypeOf, editorialVariants, type Archetype } from "@/lib/engine/builds";
import { EmblemChip, SpellChip, TalentChip, TalentList } from "@/components/ui/GameBits";
import { EDITORIAL_EMBLEMS, EDITORIAL_SPELLS, EDITORIAL_TALENTS, talentFr, talentOf, attributeFr, ITEM_CATEGORY_FR, ITEM_TAGS, type ItemCategory, type ItemTag } from "@/data/reference/items";
import { DAMAGE_FR, LANE_FR } from "@/lib/domain";


const TABS = [
  { value: "hero", label: "Par héros" },
  { value: "items", label: "Objets" },
  { value: "emblems", label: "Emblèmes" },
  { value: "spells", label: "Sorts de combat" },
];

export function BuildsView() {
  return (
    <Suspense>
      <DataGate>
        <Inner />
      </DataGate>
    </Suspense>
  );
}

function Inner() {
  const { model } = useData();
  const router = useRouter();
  const sps = useSearchParams();
  const sp = Object.fromEntries(sps.entries()) as Record<string, string | undefined>;
  const tab = TABS.some((t) => t.value === sp.tab) ? sp.tab! : "hero";
  const heroes = model.heroes;
  const items = model.items;
  const sources = Object.fromEntries(model.sourceById);
  const hero = model.heroBySlug.get(sp.hero ?? "") ?? heroes.find((h) => h.slug === "tigreal") ?? heroes[0];
  const cat = sp.cat as ItemCategory | undefined;
  const tag = sp.tagf as ItemTag | undefined;
  const editorialItems = items.every((i) => i.sourceId === "editorial");
  const talents = catalogOf(model, "talent");
  const emblemCat = catalogOf(model, "emblem");

  return (
    <>
      <PageHeader
        kicker="Équipements"
        title="Équipements & builds"
        subtitle="Builds par héros, builds adaptatifs à la composition adverse, comparaison de builds, objets, emblèmes et sorts de combat."
      />
      <div className="mb-4">
        <Suspense>
          <LinkTabs param="tab" options={TABS} defaultValue="hero" />
        </Suspense>
      </div>

      {tab === "hero" && hero && (
        <div className="grid gap-4 lg:grid-cols-[280px_1fr]">
          <Card title="Choisir un héros" className="lg:sticky lg:top-6 lg:self-start">
            <div className="mb-3 flex gap-2">
              <select name="hero" value={hero.slug} className="input" onChange={(e) => router.push(`/builds?tab=hero&hero=${e.target.value}`, { scroll: false })} aria-label="Héros">
                {heroes
                  .filter((h) => h.profile)
                  .map((h) => (
                    <option key={h.slug} value={h.slug}>
                      {h.name}
                    </option>
                  ))}
              </select>
            </div>
            <div className="flex items-center gap-3">
              <HeroAvatar hero={hero} size={56} />
              <div>
                <Link href={`/heros/${hero.slug}`} className="h-display text-xl hover:text-gold">
                  {hero.name}
                </Link>
                <div className="mt-1 flex flex-wrap gap-1">
                  {hero.roles.map((r) => (
                    <RoleBadge key={r} role={r} />
                  ))}
                </div>
              </div>
            </div>
            <dl className="mt-3 space-y-1 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted">Lane</dt>
                <dd>{hero.lanes.map((l) => LANE_FR[l]).join(", ")}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Dégâts</dt>
                <dd>{hero.damage ? DAMAGE_FR[hero.damage] : "—"}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted">Difficulté</dt>
                <dd>{hero.difficulty ?? "—"}/3</dd>
              </div>
              {hero.profile && (
                <div className="flex justify-between">
                  <dt className="text-muted">Archétype</dt>
                  <dd>{ARCHETYPE_FR[archetypeOf(hero)]}</dd>
                </div>
              )}
            </dl>
            {hero.profile && (
              <div className="mt-4 border-t border-line pt-3 text-sm">
                {(() => {
                  const e = bestEmblem(model, hero);
                  return (
                    <>
                      <p className="label">
                        Emblème conseillé ({e.source === "mlbbio" ? "communauté mlbb.io" : "modèle de l'appli"}) {e.source === "editorial" && <AVerifier />}
                      </p>
                      <p>
                        <EmblemChip name={e.emblem} />
                        <span className="mt-1 block">
                          <TalentList names={e.talents} />
                        </span>
                      </p>
                      <p className="mt-1 text-xs text-muted">{e.detail}</p>
                    </>
                  );
                })()}
              </div>
            )}
          </Card>
          <Card>
            {hero.profile ? (
              <BuildLab key={hero.slug} hero={hero} heroes={heroes} items={items} imported={model.builds.filter((b) => b.hero === hero.slug)} editorial={editorialVariants(hero)} />
            ) : (
              <Notice tone="warn">Profil incomplet pour {hero.name} : aucun modèle de build ne peut être proposé.</Notice>
            )}
          </Card>
        </div>
      )}

      {tab === "items" && (
        <Card>
          {editorialItems && (
            <div className="mb-4">
              <Notice tone="warn">Catalogue éditorial : noms, catégories et usages tactiques uniquement. Prix, statistiques et passifs changent à chaque patch et restent « Donnée indisponible » jusqu&apos;à un import.</Notice>
            </div>
          )}
          <div className="mb-4 flex flex-wrap gap-1">
            <Link href="/builds?tab=items" className={`chip ${!cat && !tag ? "border-gold text-gold" : ""}`}>
              Tous ({items.length})
            </Link>
            {(Object.keys(ITEM_CATEGORY_FR) as ItemCategory[])
              .filter((c) => items.some((i) => i.category === c))
              .map((c) => (
                <Link key={c} href={`/builds?tab=items&cat=${c}`} className={`chip ${cat === c ? "border-gold text-gold" : ""}`}>
                  {ITEM_CATEGORY_FR[c]}
                </Link>
              ))}
            <span className="mx-2 text-muted">|</span>
            {(["antiheal", "physpen", "magpen", "physdef", "magdef", "antiburst", "antitank"] as ItemTag[]).map((t) => (
              <Link key={t} href={`/builds?tab=items&tagf=${t}`} className={`chip ${tag === t ? "border-gold text-gold" : ""}`}>
                {ITEM_TAGS[t]}
              </Link>
            ))}
          </div>
          <ul className="grid gap-2 md:grid-cols-2 xl:grid-cols-3">
            {items
              .filter((i) => (!cat || i.category === cat) && (!tag || i.tags.includes(tag)))
              .map((i) => (
                <ItemRow key={i.slug} item={i} highlight={sp.item === i.slug} />
              ))}
          </ul>
          <div className="mt-3">
            <Provenance source={sources[items[0]?.sourceId ?? "editorial"]} capturedAt={items[0]?.updatedAt} />
          </div>
        </Card>
      )}

      {tab === "emblems" && (
        <div className="grid gap-4 lg:grid-cols-2 [&>*]:min-w-0">
          <Card title="Emblèmes principaux" subtitle={emblemCat.length ? "Attributs importés de la source" : "Les 7 emblèmes du système actuel"}>
            {emblemCat.length > 0 && (
              <ul className="mb-3 space-y-2 text-sm">
                {emblemCat.map((e) => (
                  <li key={e.slug} className="glass-inset rounded-2xl p-2.5">
                    <EmblemChip name={e.data.name} showEn />
                    <span className="block text-xs text-ink-2">{(e.data.attributes ?? []).map(attributeFr).join(" · ")}</span>
                  </li>
                ))}
              </ul>
            )}
            <ul className={emblemCat.length ? "hidden" : "space-y-2 text-sm"}>
              {EDITORIAL_EMBLEMS.map((e) => (
                <li key={e.slug} className="flex items-center justify-between rounded-xl border border-line p-2">
                  <EmblemChip name={e.slug} showEn />
                  <span className="text-xs text-muted">{e.roles.join(", ")}</span>
                </li>
              ))}
            </ul>
          </Card>
          {talents.length ? (
            <Card title="Talents" subtitle="Talents actuels importés de la source">
              {[1, 2, 3].map((tier) => (
                <div key={tier} className="mb-3">
                  <p className="label">Palier {tier}</p>
                  <ul className="grid gap-1 text-sm sm:grid-cols-2">
                    {talents
                      .filter((t) => t.data.tier === tier)
                      .map((t) => (
                        <li key={t.slug}>
                          <TalentChip name={t.data.name} size={26} /> {talentOf(t.data.name)?.use && <span className="text-ink-2">— {talentOf(t.data.name)!.use}</span>}
                          {t.data.benefits && <span className="block pl-7 text-[11px] text-muted">{t.data.benefits}</span>}
                        </li>
                      ))}
                  </ul>
                </div>
              ))}
              <Provenance source={sources[talents[0].sourceId]} capturedAt={talents[0].capturedAt} />
            </Card>
          ) : (
            <Card title={<span className="inline-flex items-center gap-2">Talents <AVerifier /></span>} subtitle="Système connu 2023–2025 : à revérifier contre le patch actuel (refonte possible en 2026)">
              {[1, 2, 3].map((tier) => (
                <div key={tier} className="mb-3">
                  <p className="label">Palier {tier}</p>
                  <ul className="grid gap-1 text-sm sm:grid-cols-2">
                    {EDITORIAL_TALENTS.filter((t) => t.tier === tier).map((t) => (
                      <li key={t.name}>
                        <TalentChip name={t.name} size={26} /> <span className="text-xs text-muted">({t.name})</span> <span className="text-ink-2">— {t.use}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </Card>
          )}
          <Card title="Configurations par archétype" className="lg:col-span-2" subtitle="Recommandations éditoriales + adaptations selon l'adversaire">
            <div className="overflow-x-auto">
              <table className="table-base">
                <thead>
                  <tr>
                    <th>Archétype</th>
                    <th>Emblème</th>
                    <th>Talents</th>
                    <th>Pourquoi</th>
                    <th>Adaptation</th>
                  </tr>
                </thead>
                <tbody>
                  {(Object.keys(EMBLEM_BY_ARCHETYPE) as Archetype[]).map((a) => (
                    <tr key={a}>
                      <td>{ARCHETYPE_FR[a]}</td>
                      <td>
                        <EmblemChip name={EMBLEM_BY_ARCHETYPE[a].emblem} size={22} />
                      </td>
                      <td className="text-xs">{EMBLEM_BY_ARCHETYPE[a].talents.map(talentFr).join(" · ")}</td>
                      <td className="text-xs text-ink-2">{EMBLEM_BY_ARCHETYPE[a].why}</td>
                      <td className="text-xs text-muted">
                        {a.startsWith("mm") || a.startsWith("mage") || a.startsWith("assassin")
                          ? "Contre beaucoup de burst : Fermeté / Vitalité au palier 1."
                          : a === "tank" || a === "support"
                            ? "Contre une équipe très mobile : Agilité pour suivre les rotations."
                            : "Contre beaucoup de contrôles : Ténacité au palier 2."}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </Card>
        </div>
      )}

      {tab === "spells" && (
        <Card title="Sorts de combat" subtitle="Recommandations par rôle et par situation (éditorial)">
          <ul className="grid gap-3 md:grid-cols-2">
            {EDITORIAL_SPELLS.map((s) => (
              <li key={s.slug} className="rounded-2xl border border-line bg-surface-2/50 p-3">
                <p className="font-medium">
                  <SpellChip slugOrName={s.slug} size={36} showEn />
                </p>
                <p className="text-sm text-ink-2">{s.use}</p>
                <p className="mt-1 text-xs text-muted">Pour : {s.roles.map((r) => (r === "jungle" ? "Jungle" : r)).join(", ")}</p>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-xs text-muted">Le sort conseillé pour une composition adverse précise est calculé dans le build adaptatif (onglet « Par héros »).</p>
        </Card>
      )}
    </>
  );
}
