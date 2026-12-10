"use client";
/**
 * MODE SOLO (tryhard) — pour chaque joueur :
 *  - ses lanes principales ;
 *  - ses champions (pool) avec une fiche détaillée par héros ;
 *  - les héros forts à apprendre dans ses lanes ;
 *  - les conseils pour gagner en solo queue et des ressources pour progresser.
 */
import { useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { ChevronRight, ExternalLink, PlayCircle, Plus, Target, Trophy } from "lucide-react";
import { progressPlan } from "@/lib/engine/progress";
import { Card, HeroAvatar, TierBadge } from "@/components/ui";
import { personal, usePersonal, type Player } from "@/lib/client/store";
import { COACHING_ROLES, texteDe } from "@/data/reference/coaching";
import { LANES, LANE_FR, ROLE_COLOR, type Hero, type Lane, type Role } from "@/lib/domain";
import { tierValue } from "@/lib/engine/tier";
import { ChampionGuideSheet } from "./ChampionGuideSheet";
import { useGuideContext } from "./useGuideContext";

const ROLE_OF_LANE: Record<Lane, Role> = { exp: "Fighter", jungle: "Assassin", mid: "Mage", roam: "Tank", gold: "Marksman" };
const LANE_SHORT: Record<Lane, string> = { exp: "EXP", jungle: "JGL", mid: "MID", roam: "ROAM", gold: "GOLD" };
const pct = (v: number) => `${Math.round(v)} %`;

const SOLO_TIPS = [
  "En solo, joue 2 ou 3 héros de confort par rôle : la maîtrise rapporte plus d'étoiles que de suivre chaque nouveauté de la méta.",
  "Annonce ton rôle dès la pré-draft et garde un héros « flex » pour t'adapter si ton rôle est pris.",
  "Communique avec les signaux plutôt qu'avec le chat : « Rassemblement Tortue », « Ennemi manquant », « Reculez ».",
  "Joue pour les objectifs, pas pour les kills : un pick = une Tortue, une tour ou un Seigneur.",
  "Coupe le chat d'un coéquipier toxique dès le premier message ; l'alerte anti-tilt te dit quand faire une pause.",
  "Après chaque partie, ajoute une annotation (lane gagnée, détruit en early…) : tes tendances apparaissent dans Stats.",
];

const yt = (q: string) => `https://www.youtube.com/results?search_query=${encodeURIComponent(q)}`;

export function SoloView() {
  const g = useGuideContext();
  const me = usePersonal();
  const [who, setWho] = useState<Player["id"]>("moi");
  const [open, setOpen] = useState<Hero | null>(null);
  const player = me.players.find((p) => p.id === who)!;
  const mains = player.lanesPrincipales ?? [];
  const idx = g.model.heroBySlug;

  // Champions du joueur : par lane (lanes principales d'abord)
  const laneOrder = [...mains, ...LANES.filter((l) => !mains.includes(l))];
  const champions = laneOrder.flatMap((l) => (player.pool[l] ?? []).map((s) => ({ lane: l, hero: idx.get(s) })).filter((x): x is { lane: Lane; hero: Hero } => !!x.hero));
  const inPool = new Set(champions.map((c) => c.hero.slug));
  // Héros joués d'après le profil du jeu, absents du pool
  const played = Object.entries(player.heroStatsSaison ?? player.heroStats ?? {})
    .filter(([s]) => !inPool.has(s) && idx.get(s))
    .sort((a, b) => (b[1].matches ?? 0) - (a[1].matches ?? 0))
    .slice(0, 6);

  // À apprendre : héros forts de la méta dans chaque lane principale, hors pool
  const toLearn = useMemo(
    () =>
      mains.map((lane) => ({
        lane,
        list: g.heroes
          .filter((h) => h.profile && h.lanes.includes(lane) && !inPool.has(h.slug) && tierValue(g.tiers[h.slug]) >= 0.6)
          .sort((a, b) => (g.stats[b.slug]?.winRate ?? 0) + tierValue(g.tiers[b.slug]) * 5 - ((g.stats[a.slug]?.winRate ?? 0) + tierValue(g.tiers[a.slug]) * 5))
          .slice(0, 4),
      })),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [mains.join(), g, champions.length],
  );

  // Plan de progression personnalisé
  const lastSeason = [...(player.releves ?? [])].reverse().find((r) => r.scope === "saison")?.stats ?? null;
  const goals = progressPlan({
    mains,
    pool: player.pool,
    heroName: (s) => idx.get(s)?.name ?? s,
    season: player.heroStatsSaison,
    lastSeason,
    matches: me.matches.filter((m) => (m.player ?? "moi") === who),
    suggestions: Object.fromEntries(toLearn.map((x) => [x.lane, x.list.map((h) => h.slug)])),
  });
  const toggleMain = (l: Lane) => personal.setMainLanes(who, mains.includes(l) ? mains.filter((x) => x !== l) : [...mains, l]);
  const statOf = (s: string) => player.heroStatsSaison?.[s] ?? player.heroStats?.[s];

  return (
    <div className="space-y-4">
      {/* Joueur */}
      <div className="flex rounded-full bg-white/5 p-0.5 text-sm">
        {me.players.map((p) => (
          <button key={p.id} onClick={() => setWho(p.id)} className={clsx("min-h-10 flex-1 rounded-full transition-colors duration-150", who === p.id ? "glass-pill font-semibold" : "text-muted")}>
            {p.nom}
          </button>
        ))}
      </div>

      {/* Lanes principales */}
      <Card title="Tes lanes principales" subtitle="Dans l'ordre de préférence · elles orientent les conseils ci-dessous">
        <div className="flex gap-1.5">
          {LANES.map((l) => {
            const i = mains.indexOf(l);
            const c = ROLE_COLOR[ROLE_OF_LANE[l]];
            return (
              <button
                key={l}
                onClick={() => toggleMain(l)}
                aria-pressed={i >= 0}
                className="relative min-h-11 flex-1 rounded-2xl border text-[12px] font-bold"
                style={i >= 0 ? { background: c, borderColor: c, color: "#000" } : { borderColor: `${c}66`, color: c }}
              >
                {LANE_SHORT[l]}
                {i >= 0 && <span className="absolute -right-1 -top-1.5 grid h-5 w-5 place-items-center rounded-full bg-black text-[10px] text-white ring-1 ring-white/30">{i + 1}</span>}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Plan de progression */}
      <Card title={<span className="inline-flex items-center gap-2"><Target size={18} className="text-gold" /> Ton plan de progression</span>} subtitle="Calculé à partir de tes chiffres (profil du jeu, journal, annotations)">
        <ol className="space-y-2.5">
          {goals.map((g, i) => (
            <li key={g.titre} className="flex gap-2.5">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-gold text-xs font-bold text-black">{i + 1}</span>
              <span className="min-w-0 text-sm">
                <b>{g.titre}</b>
                <span className="block text-xs leading-snug text-ink-2">{g.detail}</span>
                {g.lien && (
                  <Link href={g.lien} className="text-xs text-primary">
                    Ouvrir →
                  </Link>
                )}
              </span>
            </li>
          ))}
        </ol>
        {!lastSeason && <p className="mt-2 text-[11px] text-muted">Importe ta capture « Statistiques » (onglet Stats) pour un plan encore plus précis.</p>}
      </Card>

      {/* Mes champions */}
      <Card title="Tes champions" subtitle="Touchez un héros : quand le prendre, contre qui, avec qui, build, notes, vidéos">
        {champions.length ? (
          <ul className="space-y-1.5">
            {champions.map(({ lane, hero }) => {
              const st = statOf(hero.slug);
              return (
                <li key={`${lane}-${hero.slug}`}>
                  <button onClick={() => setOpen(hero)} className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-white/5 bg-white/[0.03] px-2.5 text-left">
                    <HeroAvatar hero={hero} size={40} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold">{hero.name}</span>
                      <span className="block text-[11px] text-muted">
                        {LANE_FR[lane]}
                        {st?.matches != null && ` · ${st.matches} p.`}
                        {st?.winRate != null && ` · ${pct(st.winRate)}`}
                        {player.notesHeros?.[hero.slug] && " · 📝"}
                      </span>
                    </span>
                    <TierBadge tier={g.tiers[hero.slug]} size="sm" />
                    <ChevronRight size={16} className="text-muted" />
                  </button>
                </li>
              );
            })}
          </ul>
        ) : (
          <p className="text-sm text-muted">Ajoute tes héros dans l&apos;onglet Duo (pools par lane) ou depuis les suggestions ci-dessous.</p>
        )}
        {played.length > 0 && (
          <div className="mt-3">
            <p className="label">Joués d&apos;après ton profil du jeu (pas encore dans tes champions)</p>
            <ul className="space-y-1.5">
              {played.map(([s, st]) => {
                const h = idx.get(s)!;
                const lane = (h.lanes.find((l) => mains.includes(l as Lane)) ?? h.lanes[0]) as Lane;
                return (
                  <li key={s} className="flex items-center gap-2.5">
                    <HeroAvatar hero={h} size={32} />
                    <span className="min-w-0 flex-1 text-sm">
                      {h.name} <span className="text-xs text-muted">{st.matches ?? "?"} p. · {st.winRate != null ? pct(st.winRate) : "—"}</span>
                    </span>
                    {lane && (
                      <button className="btn-ghost min-h-9 px-2.5 text-xs" onClick={() => personal.togglePool(who, lane, s)}>
                        <Plus size={14} /> {LANE_SHORT[lane]}
                      </button>
                    )}
                  </li>
                );
              })}
            </ul>
          </div>
        )}
      </Card>

      {/* À apprendre */}
      {toLearn.some((x) => x.list.length) && (
        <Card title="Forts en ce moment dans tes lanes" subtitle="Tier S+ / S en Mythical Glory+, pas encore dans tes champions">
          {toLearn.map(({ lane, list }) =>
            list.length ? (
              <div key={lane} className="mb-3 last:mb-0">
                <p className="label">{LANE_FR[lane]}</p>
                <ul className="space-y-1.5">
                  {list.map((h) => {
                    const st = g.stats[h.slug];
                    return (
                      <li key={h.slug} className="flex items-center gap-2.5">
                        <button onClick={() => setOpen(h)} className="flex min-w-0 flex-1 items-center gap-2.5 text-left">
                          <HeroAvatar hero={h} size={36} />
                          <span className="min-w-0">
                            <span className="block truncate text-sm font-semibold">{h.name}</span>
                            <span className="block text-[11px] text-muted">{st ? `${pct(st.winRate)} de victoires · ban ${pct(st.banRate)}` : "—"}</span>
                          </span>
                        </button>
                        <TierBadge tier={g.tiers[h.slug]} size="sm" />
                        <button className="btn-ghost min-h-9 px-2.5 text-xs" onClick={() => personal.togglePool(who, lane, h.slug)} aria-label={`Ajouter ${h.name} à tes champions`}>
                          <Plus size={14} />
                        </button>
                      </li>
                    );
                  })}
                </ul>
              </div>
            ) : null,
          )}
        </Card>
      )}

      {/* Tryhard solo */}
      <Card title={<span className="inline-flex items-center gap-2"><Trophy size={18} className="text-gold" /> Gagner en solo</span>}>
        <ul className="list-disc space-y-1.5 pl-5 text-sm text-ink-2">
          {SOLO_TIPS.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        {mains.map((l) => {
          const r = COACHING_ROLES.find((x) => x.id === l);
          if (!r) return null;
          return (
            <div key={l} className="mt-3">
              <p className="label">{LANE_FR[l]} en solo</p>
              <ul className="list-disc space-y-1 pl-5 text-sm text-ink-2">
                {r.sections.rush.map((p, i) => (
                  <li key={i}>{texteDe(p)}</li>
                ))}
              </ul>
              <Link href={`/coaching/${l}`} className="text-xs text-primary">
                Coaching complet {LANE_FR[l]} (checklist, erreurs, vision) →
              </Link>
            </div>
          );
        })}
      </Card>

      {/* Ressources */}
      <Card title="Ressources pour progresser" subtitle="Recherches YouTube : choisis les vidéos récentes (patch actuel)">
        <ul className="space-y-1.5">
          {mains.flatMap((l) => [
            { label: `${LANE_FR[l]} : guide haut niveau (français)`, url: yt(`mlbb ${LANE_FR[l]} guide mythical immortal français`) },
            { label: `${LANE_FR[l]} : parties de pros commentées (MPL)`, url: yt(`MPL ${LANE_FR[l]} POV gameplay`) },
          ]).concat([
            { label: "Lire la carte et les rotations", url: yt("mlbb macro rotation map awareness guide") },
            { label: "Draft : picks et bans à haut niveau", url: yt("mlbb draft guide mythical glory pick ban") },
          ]).map((v) => (
            <li key={v.url}>
              <a href={v.url} target="_blank" rel="noreferrer" className="flex min-h-10 items-center gap-2 text-sm text-primary">
                <PlayCircle size={18} className="shrink-0" /> {v.label} <ExternalLink size={12} className="text-muted" />
              </a>
            </li>
          ))}
        </ul>
      </Card>

      {open && <ChampionGuideSheet hero={open} who={who} onClose={() => setOpen(null)} />}
    </div>
  );
}
