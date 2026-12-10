"use client";
/**
 * SALLE DU TEMPS — séance de tryhard.
 *  1. Préparer : joueur, 1 ou 2 rôles, héros à entraîner (4 maximum).
 *  2. Pendant la séance :
 *     - « Quel héros pick ? » selon leur compo (et la tienne) ;
 *     - « Booster » : coaching précis selon le héros, la phase et la situation de la partie ;
 *     - objectifs de la séance (checklist du rôle) ;
 *     - parties de la séance (résultat en 1 tap, bilan par héros).
 */
import { useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { Flame, Hourglass, Rocket, Swords, Target, Trophy, XCircle } from "lucide-react";
import { Card, HeroAvatar, Notice } from "@/components/ui";
import { personal, poolOf, usePersonal, type Seance } from "@/lib/client/store";
import { COACHING_ROLES, texteDe, type Point } from "@/data/reference/coaching";
import { counterItems } from "@/lib/engine/builds";
import { championGuide } from "@/lib/engine/guide";
import { rankTrained, spikeAdvice, PHASE_PERIODES, type Etat, type Phase } from "@/lib/engine/seance";
import { tierValue } from "@/lib/engine/tier";
import { LANES, LANE_FR, ROLE_COLOR, type Hero, type Lane, type Role } from "@/lib/domain";
import { DataGate } from "@/components/views/Loading";
import { useGuideContext } from "@/components/solo/useGuideContext";
import { HeroSearch } from "./HeroSearch";
import { AntiTiltBanner } from "@/components/rush/AntiTilt";

const ROLE_OF_LANE: Record<Lane, Role> = { exp: "Fighter", jungle: "Assassin", mid: "Mage", roam: "Tank", gold: "Marksman" };
const LANE_SHORT: Record<Lane, string> = { exp: "EXP", jungle: "JGL", mid: "MID", roam: "ROAM", gold: "GOLD" };

export function SalleView() {
  return (
    <DataGate>
      <Inner />
    </DataGate>
  );
}

function Inner() {
  const me = usePersonal();
  const s = me.prefs.seance;
  return s?.startedAt ? <Active s={s} /> : <Preparation s={s ?? null} />;
}

/** Segment de choix (style iOS). */
function Seg<T extends string>({ value, options, onChange }: { value: T; options: [T, string][]; onChange: (v: T) => void }) {
  return (
    <div className="flex rounded-full bg-white/5 p-0.5 text-sm">
      {options.map(([v, label]) => (
        <button key={v} onClick={() => onChange(v)} className={clsx("min-h-10 flex-1 rounded-full transition-colors duration-150", value === v ? "glass-pill font-semibold" : "text-muted")}>
          {label}
        </button>
      ))}
    </div>
  );
}

function BigPoints({ items }: { items: (Point | string)[] }) {
  return (
    <ul className="space-y-2">
      {items.map((p, i) => (
        <li key={i} className="flex gap-2.5 text-[16px] leading-snug">
          <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-gold" />
          <span>{typeof p === "string" ? p : texteDe(p)}</span>
        </li>
      ))}
    </ul>
  );
}

// ------------------------------------------------------------------ 1. Préparation
function Preparation({ s }: { s: Seance | null }) {
  const g = useGuideContext();
  const me = usePersonal();
  const who = s?.player ?? "moi";
  const player = me.players.find((p) => p.id === who)!;
  const lanes = s?.lanes?.length ? s.lanes : (player.lanesPrincipales ?? []).slice(0, 1);
  const heroes = s?.heroes ?? [];
  const set = (patch: Partial<Seance>) => personal.setSeance({ player: who, lanes, heroes, startedAt: null, ...patch });
  const suggestions = useMemo(() => {
    const pool = lanes.flatMap((l) => player.pool[l] ?? []);
    const meta = g.heroes
      .filter((h) => h.profile && lanes.some((l) => h.lanes.includes(l)))
      .sort((a, b) => tierValue(g.tiers[b.slug]) - tierValue(g.tiers[a.slug]))
      .slice(0, 12)
      .map((h) => h.slug);
    return [...new Set([...pool, ...meta])];
  }, [lanes, player, g]);

  return (
    <div className="space-y-3">
      <Card title={<span className="inline-flex items-center gap-2"><Hourglass size={18} className="text-gold" /> Préparer la séance</span>} subtitle="Une séance = un ou deux rôles et quelques héros que tu joues exclusivement">
        <div className="space-y-4">
          <Seg value={who} options={me.players.map((p) => [p.id, p.nom] as [typeof who, string])} onChange={(v) => personal.setSeance({ player: v, lanes: [], heroes: [], startedAt: null })} />
          <div>
            <p className="label">Rôle(s) · 2 maximum</p>
            <div className="flex gap-1.5">
              {LANES.map((l) => {
                const on = lanes.includes(l);
                const c = ROLE_COLOR[ROLE_OF_LANE[l]];
                return (
                  <button
                    key={l}
                    onClick={() => set({ lanes: on ? lanes.filter((x) => x !== l) : [...lanes, l].slice(-2) })}
                    aria-pressed={on}
                    className="min-h-11 flex-1 rounded-2xl border text-[12px] font-bold"
                    style={on ? { background: c, borderColor: c, color: "#000" } : { borderColor: `${c}66`, color: c }}
                  >
                    {LANE_SHORT[l]}
                  </button>
                );
              })}
            </div>
          </div>
          <div>
            <p className="label">Héros à entraîner · 4 maximum</p>
            <HeroSearch heroes={g.heroes.filter((h) => h.profile)} selected={heroes} onChange={(h) => set({ heroes: h })} max={4} suggestions={suggestions} />
            <p className="mt-1 text-[11px] text-muted">Suggestions : tes héros de ces lanes, puis les plus forts du moment.</p>
          </div>
          <button className="btn-gold min-h-14 w-full text-base" disabled={!lanes.length || !heroes.length} onClick={() => set({ startedAt: new Date().toISOString(), coches: {} })}>
            <Rocket size={18} /> Entrer dans la Salle du temps
          </button>
        </div>
      </Card>
      <Notice>
        Pendant la séance, tu ne joues que ces héros dans ce(s) rôle(s). L&apos;appli te dit lequel prendre selon leur compo, te coache pendant la partie selon la situation et suit tes résultats.
      </Notice>
    </div>
  );
}

// ------------------------------------------------------------------ 2. Séance en cours
function Active({ s }: { s: Seance }) {
  const g = useGuideContext();
  const me = usePersonal();
  const player = me.players.find((p) => p.id === s.player)!;
  const partner = me.players.find((p) => p.id !== s.player)!;
  const trained = s.heroes.map((x) => g.model.heroBySlug.get(x)).filter((h): h is Hero => !!h);
  const since = new Date(s.startedAt!).getTime();
  const games = me.matches.filter((m) => (m.player ?? "moi") === s.player && new Date(m.createdAt ?? m.playedAt).getTime() >= since);
  const wins = games.filter((m) => m.result === "win").length;

  // Compo de la partie : dernière draft si récente, modifiable
  const dd = me.derniereDraft;
  const recent = dd && Date.now() - new Date(dd.at).getTime() < 90 * 60_000 ? dd : null;
  const [enemies, setEnemies] = useState<string[]>(recent?.enemies ?? []);
  const [allies, setAllies] = useState<string[]>(recent?.allies?.filter((a) => !s.heroes.includes(a)) ?? []);
  const enemyHeroes = enemies.map((x) => g.model.heroBySlug.get(x)).filter((h): h is Hero => !!h);
  const allyHeroes = allies.map((x) => g.model.heroBySlug.get(x)).filter((h): h is Hero => !!h);

  // Ta forme sur chaque héros : profil du jeu (saison) sinon journal
  const personalStats = Object.fromEntries(
    trained.map((h) => {
      const st = player.heroStatsSaison?.[h.slug] ?? player.heroStats?.[h.slug];
      return [h.slug, st?.matches && st.winRate != null ? { games: st.matches, wins: Math.round((st.matches * st.winRate) / 100) } : { games: 0, wins: 0 }];
    }),
  );
  const ranking = useMemo(() => rankTrained(trained, { enemies: enemyHeroes, allies: allyHeroes, combos: g.combos, matchups: g.matchups, tiers: g.tiers, personal: personalStats }), [trained, enemyHeroes, allyHeroes, g]); // eslint-disable-line react-hooks/exhaustive-deps

  // Booster
  const [heroSlug, setHeroSlug] = useState(s.heroes[0]);
  const [phase, setPhase] = useState<Phase>("early");
  const [etat, setEtat] = useState<Etat>("egalite");
  const hero = g.model.heroBySlug.get(heroSlug ?? "") ?? trained[0];
  const laneOfHero = (h: Hero) => s.lanes.find((l) => h.lanes.includes(l)) ?? s.lanes[0];
  const role = hero ? COACHING_ROLES.find((r) => r.id === laneOfHero(hero)) : undefined;
  const guide = useMemo(() => (hero ? championGuide(hero, { ...g, partnerPool: poolOf(partner) }) : null), [hero, g, partner]);
  const periodes = role?.sections.timeline?.filter((t) => PHASE_PERIODES[phase].includes(t.periode)) ?? [];
  const items = counterItems(enemyHeroes).slice(0, 2);
  const threat = hero && enemyHeroes.length ? guide?.badAgainst.find((b) => enemies.includes(b.hero.slug)) : undefined;

  const record = (h: Hero, result: "win" | "loss") =>
    personal.addMatch({
      playedAt: new Date().toISOString().slice(0, 10),
      hero: h.slug,
      role: ROLE_OF_LANE[laneOfHero(h)],
      result,
      kills: 0,
      deaths: 0,
      assists: 0,
      sansKda: true,
      durationMin: null,
      mvp: false,
      rank: null,
      notes: null,
      entry: "seance",
      player: s.player,
      gameId: `g${Date.now()}`,
      enemies: enemies.length ? enemies : undefined,
    });

  const coches = s.coches ?? {};
  const toggleCoche = (lane: Lane, i: number) => {
    const cur = coches[lane] ?? [];
    personal.setSeance({ coches: { ...coches, [lane]: cur.includes(i) ? cur.filter((x) => x !== i) : [...cur, i] } });
  };

  return (
    <div className="space-y-3">
      <AntiTiltBanner />
      {/* En-tête de séance */}
      <section className="card space-y-2 p-3" style={{ backgroundImage: "linear-gradient(120deg, rgba(247,201,72,0.16), transparent 60%)" }}>
        <div className="flex items-center gap-2">
          <Hourglass size={20} className="text-gold" />
          <p className="h-display flex-1 text-lg">
            Séance · {player.nom} · {s.lanes.map((l) => LANE_FR[l]).join(" + ")}
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {trained.map((h) => (
            <HeroAvatar key={h.slug} hero={h} size={34} />
          ))}
          <span className="ml-auto text-sm">
            <b className="tabular-nums">{games.length}</b> partie(s){games.length > 0 && <> · <b className={wins / games.length >= 0.5 ? "text-good" : "text-bad"}>{Math.round((wins / games.length) * 100)} %</b></>}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-2">
          <button className="btn-ghost min-h-10 text-sm" onClick={() => personal.setSeance({ startedAt: null })}>
            Modifier
          </button>
          <button
            className="btn-ghost min-h-10 text-sm text-bad"
            onClick={() => confirm(`Terminer la séance ? (${games.length} partie(s), ${wins} victoire(s)) Les parties restent dans ton journal.`) && personal.setSeance(null)}
          >
            Terminer
          </button>
        </div>
      </section>

      {/* Quel héros pick ? */}
      <Card title={<span className="inline-flex items-center gap-2"><Swords size={18} className="text-gold" /> Quel héros pick ?</span>} subtitle="Entre leurs héros (et les tiens) : l'appli classe tes héros entraînés">
        <p className="label">Leur compo</p>
        <HeroSearch heroes={g.heroes} selected={enemies} onChange={setEnemies} max={5} placeholder="Héros adverses…" />
        <details className="mt-2">
          <summary className="cursor-pointer list-none text-xs text-primary [&::-webkit-details-marker]:hidden">Ajouter tes alliés (synergies) ›</summary>
          <div className="mt-2">
            <HeroSearch heroes={g.heroes} selected={allies} onChange={setAllies} max={4} placeholder="Tes alliés…" />
          </div>
        </details>
        <ol className="mt-3 space-y-2">
          {ranking.map((r, i) => (
            <li key={r.hero.slug} className={clsx("rounded-2xl border p-2.5", i === 0 ? "border-gold/50 bg-gold/10" : "border-white/10 bg-white/[0.03]")}>
              <div className="flex items-center gap-2.5">
                <HeroAvatar hero={r.hero} size={40} />
                <p className="flex-1 font-semibold">
                  {i === 0 && enemies.length > 0 && <span className="mr-1 text-xs font-bold text-gold">PICK →</span>}
                  {r.hero.name}
                </p>
                <span className="text-xl font-bold tabular-nums text-gold">{r.score}</span>
              </div>
              {(r.pour.length > 0 || r.contre.length > 0) && (
                <ul className="mt-1.5 space-y-0.5 text-xs">
                  {r.pour.map((t) => (
                    <li key={t} className="text-good">+ {t}</li>
                  ))}
                  {r.contre.map((t) => (
                    <li key={t} className="text-bad">− {t}</li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
        {!enemies.length && <p className="mt-2 text-xs text-muted">Sans compo adverse, le classement se fait sur la méta et ta forme. La compo de ta dernière draft est reprise automatiquement.</p>}
      </Card>

      {/* Booster en partie */}
      {hero && (
        <Card title={<span className="inline-flex items-center gap-2"><Flame size={18} className="text-gold" /> Booster en partie</span>} subtitle="Choisis ton héros, la phase et la situation : coaching précis, en gros, d'un coup d'œil">
          <div className="space-y-2">
            <div className="flex gap-1.5 overflow-x-auto" data-no-swipe>
              {trained.map((h) => (
                <button key={h.slug} onClick={() => setHeroSlug(h.slug)} className={clsx("flex shrink-0 items-center gap-1.5 rounded-full border py-1 pl-1 pr-3 text-sm", h.slug === hero.slug ? "border-gold bg-gold/15 font-semibold" : "border-white/10")}>
                  <HeroAvatar hero={h} size={26} /> {h.name}
                </button>
              ))}
            </div>
            <Seg value={phase} options={[["early", "Début"], ["mid", "Milieu"], ["late", "Fin"]]} onChange={setPhase} />
            <Seg value={etat} options={[["avance", "En avance"], ["egalite", "Égalité"], ["retard", "En retard"]]} onChange={setEtat} />
          </div>
          <div className="mt-4 space-y-4">
            {spikeAdvice(hero, phase) && <p className="rounded-2xl border border-gold/40 bg-gold/10 p-3 text-[16px] font-semibold leading-snug">{spikeAdvice(hero, phase)}</p>}
            {periodes.map((t) => (
              <div key={t.periode}>
                <p className="label">{t.periode}</p>
                <BigPoints items={t.points} />
              </div>
            ))}
            {role?.sections.situations && (
              <div>
                <p className={clsx("label", etat === "avance" ? "text-good" : etat === "retard" ? "text-bad" : "")}>{etat === "avance" ? "En avance" : etat === "retard" ? "En retard" : "À égalité"}</p>
                <BigPoints items={role.sections.situations[etat]} />
              </div>
            )}
            {guide && guide.howTo.length > 0 && (
              <div>
                <p className="label">Avec {hero.name}</p>
                <BigPoints items={guide.howTo} />
              </div>
            )}
            {(threat || items.length > 0) && (
              <div>
                <p className="label">Face à leur compo</p>
                <BigPoints
                  items={[
                    ...(threat ? [`Méfie-toi de ${threat.hero.name}${threat.text ? ` : ${threat.text}` : ""}.`] : []),
                    ...items.map((n) => `${n.besoin} : ${n.items.slice(0, 3).join(", ")} (${n.pourquoi}).`),
                  ]}
                />
              </div>
            )}
          </div>
        </Card>
      )}

      {/* Objectifs de la séance */}
      <Card title={<span className="inline-flex items-center gap-2"><Target size={18} className="text-gold" /> Objectifs de la séance</span>} subtitle="Coche ce que tu réussis régulièrement pendant la séance">
        <ul className="space-y-1">
          {[...s.lanes.flatMap((l) => (COACHING_ROLES.find((r) => r.id === l)?.sections.checklist ?? []).map((c, i) => ({ lane: l, i, c })))].map(({ lane, i, c }) => {
            const on = (coches[lane] ?? []).includes(i);
            return (
              <li key={`${lane}-${i}`}>
                <button onClick={() => toggleCoche(lane, i)} aria-pressed={on} className={clsx("flex min-h-12 w-full items-center gap-3 rounded-xl px-2 text-left text-[15px]", on ? "bg-good/10 text-ink" : "text-ink-2")}>
                  <span className={clsx("grid h-6 w-6 shrink-0 place-items-center rounded-full border text-xs", on ? "border-good bg-good text-black" : "border-white/30")}>{on ? "✓" : ""}</span>
                  <span className="flex-1">{c}</span>
                  {s.lanes.length > 1 && <span className="text-[10px] text-muted">{LANE_SHORT[lane]}</span>}
                </button>
              </li>
            );
          })}
          <li className="px-2 pt-1 text-xs text-muted">Toujours : annoter chaque partie, pause après 2 défaites d&apos;affilée, jouer uniquement les héros de la séance.</li>
        </ul>
      </Card>

      {/* Parties de la séance */}
      <Card title={<span className="inline-flex items-center gap-2"><Trophy size={18} className="text-gold" /> Parties de la séance</span>}>
        <div className="space-y-2">
          {trained.map((h) => {
            const hg = games.filter((m) => m.hero === h.slug);
            const hw = hg.filter((m) => m.result === "win").length;
            return (
              <div key={h.slug} className="flex items-center gap-2">
                <HeroAvatar hero={h} size={34} />
                <span className="min-w-0 flex-1 text-sm">
                  <b>{h.name}</b>
                  <span className="block text-xs text-muted">{hg.length ? `${hw} V / ${hg.length - hw} D` : "pas encore joué"}</span>
                </span>
                <button className="btn-good min-h-10 px-3 text-sm" onClick={() => record(h, "win")} aria-label={`Victoire avec ${h.name}`}>
                  <Trophy size={15} />
                </button>
                <button className="btn-bad min-h-10 px-3 text-sm" onClick={() => record(h, "loss")} aria-label={`Défaite avec ${h.name}`}>
                  <XCircle size={15} />
                </button>
              </div>
            );
          })}
        </div>
        <p className="mt-2 text-[11px] text-muted">
          Les parties vont dans ton journal (annotations dans <Link href="/profil" className="text-primary">Stats</Link>). Après 2 défaites d&apos;affilée, l&apos;alerte anti-tilt s&apos;affiche.
        </p>
      </Card>

      {/* Coaching du rôle */}
      <Card title="Coaching du rôle">
        {s.lanes.map((l) => {
          const r = COACHING_ROLES.find((x) => x.id === l);
          return r ? (
            <div key={l} className="mb-3 last:mb-0">
              <p className="label">{LANE_FR[l]} · draft</p>
              <BigPoints items={r.sections.draft ?? []} />
              <Link href={`/coaching/${l}`} className="text-xs text-primary">
                Coaching complet {LANE_FR[l]} →
              </Link>
            </div>
          ) : null;
        })}
      </Card>
    </div>
  );
}
