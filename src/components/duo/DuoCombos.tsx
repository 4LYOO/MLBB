"use client";
/**
 * Onglet Duo : vos meilleurs combos (à partir de vos pools), héros à apprendre,
 * ordre de pick, bans et plan de jeu expliqué.
 */
import { useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { Ban, GraduationCap, Sparkles, Swords } from "lucide-react";
import { Card, HeroAvatar, TierBadge } from "@/components/ui";
import { useData } from "@/lib/client/data";
import { usePersonal } from "@/lib/client/store";
import { DEFAULT_PERIOD, DEFAULT_RANK, statsContext } from "@/lib/data/views";
import { comboMap } from "@/lib/engine/editorial";
import { duoCombos, heroesToLearn } from "@/lib/engine/duo";
import { duoPairs } from "@/lib/engine/rush";
import { LANES, LANE_FR, RANK_FR, ROLE_COLOR, type Lane, type Role } from "@/lib/domain";

const LANE_SHORT: Record<Lane, string> = { exp: "EXP", jungle: "JGL", mid: "MID", roam: "ROAM", gold: "GOLD" };
/** Couleur d'une lane = couleur du rôle qui l'occupe habituellement (comme dans le Draft). */
const ROLE_OF_LANE: Record<Lane, Role> = { exp: "Fighter", jungle: "Assassin", mid: "Mage", roam: "Tank", gold: "Marksman" };

/** Choix de la lane d'un joueur : « Toutes » ou une lane où il a des héros. */
function LanePicker({ label, color, lanes, value, onChange }: { label: string; color: string; lanes: Lane[]; value: Lane | null; onChange: (l: Lane | null) => void }) {
  return (
    <div className="flex items-center gap-1.5">
      <span className="w-14 shrink-0 break-words text-[11px] font-bold leading-tight" style={{ color }}>
        {label}
      </span>
      <div className="flex min-w-0 flex-1 gap-1" data-no-swipe>
        <button onClick={() => onChange(null)} aria-pressed={value === null} className={clsx("min-h-9 shrink-0 rounded-2xl border px-2 text-[11px] font-bold", value === null ? "border-white/40 bg-white/15 text-ink" : "border-white/10 text-muted")}>
          Tout
        </button>
        {LANES.map((l) => {
          const on = value === l;
          const has = lanes.includes(l);
          const c = ROLE_COLOR[ROLE_OF_LANE[l]];
          return (
            <button
              key={l}
              disabled={!has}
              onClick={() => onChange(on ? null : l)}
              aria-pressed={on}
              className="min-h-9 min-w-0 flex-1 rounded-2xl border px-0.5 text-[10px] font-bold disabled:opacity-25"
              style={on ? { background: c, borderColor: c, color: "#000" } : { borderColor: `${c}66`, color: c }}
            >
              {LANE_SHORT[l]}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export function DuoCombos() {
  const { model } = useData();
  const me = usePersonal();
  const nom = (id: "moi" | "elle") => me.players.find((p) => p.id === id)?.nom ?? id;
  const pools = useMemo(
    () => ({
      moi: me.players.find((p) => p.id === "moi")?.pool ?? {},
      elle: me.players.find((p) => p.id === "elle")?.pool ?? {},
    }),
    [me.players],
  );
  const input = useMemo(() => {
    const ctx = statsContext(model, DEFAULT_RANK, DEFAULT_PERIOD);
    const records = Object.fromEntries(duoPairs(me.matches).map((p) => [`${p.moi}+${p.elle}`, { games: p.games, wins: p.wins }]));
    return {
      heroes: model.heroes,
      pools,
      combos: comboMap(),
      matchups: model.matchups.map((m) => ({ slug: m.slug, other: m.other, kind: m.kind, score: m.score, unit: m.unit, sourceId: m.sourceId })),
      tiers: ctx.tierMap,
      stats: ctx.statMap,
      records,
    };
  }, [model, pools, me.matches]);
  // Lanes choisies (par défaut : les rôles du Draft s'ils sont renseignés).
  const lanesOf = (pool: Partial<Record<Lane, string[]>>) => LANES.filter((l) => (pool[l] ?? []).length);
  const [laneMoi, setLaneMoi] = useState<Lane | null>(() => {
    const l = me.prefs.rolesDraft?.moi ?? null;
    return l && lanesOf(pools.moi).includes(l) ? l : null;
  });
  const [laneElle, setLaneElle] = useState<Lane | null>(() => {
    const l = me.prefs.rolesDraft?.elle ?? null;
    return l && lanesOf(pools.elle).includes(l) ? l : null;
  });
  const all = useMemo(() => duoCombos(input, 1000), [input]);
  const combos = all.filter((c) => (!laneMoi || c.laneMoi === laneMoi) && (!laneElle || c.laneElle === laneElle)).slice(0, laneMoi && laneElle ? 10 : 6);
  const learn = useMemo(() => heroesToLearn(input, 3), [input]);
  const filled = (p: object) => Object.values(p).some((l) => (l as string[]).length);

  if (!filled(pools.moi) || !filled(pools.elle))
    return (
      <Card title="Vos combos">
        <p className="text-sm text-muted">Ajoutez quelques héros à chacun de vos pools (plus bas) : l&apos;app vous proposera vos meilleurs combos, l&apos;ordre de pick et les héros à apprendre.</p>
      </Card>
    );

  return (
    <>
      <Card title="Vos meilleurs combos" subtitle={`D'après vos pools · méta ${RANK_FR[DEFAULT_RANK]} · touchez un combo pour le plan de jeu`}>
        {/* Filtre par lane : pour voir les combos d'une situation précise (ex. toi jungle, elle roam) */}
        <div className="mb-3 space-y-1.5">
          <LanePicker label={nom("moi")} color="var(--color-primary)" lanes={lanesOf(pools.moi)} value={laneMoi} onChange={setLaneMoi} />
          <LanePicker label={nom("elle")} color="#e66767" lanes={lanesOf(pools.elle)} value={laneElle} onChange={setLaneElle} />
          <p className="text-[11px] text-muted">
            {laneMoi || laneElle
              ? `${combos.length} combo(s) : ${laneMoi ? LANE_FR[laneMoi] : "toutes lanes"} pour ${nom("moi")}, ${laneElle ? LANE_FR[laneElle] : "toutes lanes"} pour ${nom("elle")}.`
              : "Toutes lanes : vos 6 meilleurs combos. Choisissez une lane pour chacun pour voir tous les combos de cette situation."}
          </p>
        </div>
        <ul className="space-y-2">
          {combos.map((c, i) => (
            <li key={`${c.moi.slug}+${c.elle.slug}`}>
              <details className="group rounded-[22px] border border-white/10 bg-white/[0.03]" open={i === 0}>
                <summary className="flex min-h-16 cursor-pointer list-none items-center gap-2 p-2.5 [&::-webkit-details-marker]:hidden">
                  <span className="flex -space-x-2">
                    <HeroAvatar hero={c.moi} size={42} />
                    <HeroAvatar hero={c.elle} size={42} />
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[15px] font-semibold">
                      {c.moi.name} + {c.elle.name}
                    </span>
                    <span className="block text-[11px] text-muted">
                      <span className="text-primary">{nom("moi")}</span> {LANE_SHORT[c.laneMoi]} · <span className="text-[#e66767]">{nom("elle")}</span> {LANE_SHORT[c.laneElle]}
                      {c.ultCombo && <span className="ml-1 text-gold">· combo</span>}
                    </span>
                  </span>
                  <span className="flex flex-col items-end gap-0.5">
                    <span className="text-xl font-bold tabular-nums text-gold">{c.score}</span>
                    <span className="flex gap-0.5">
                      <TierBadge tier={c.tierMoi} size="sm" />
                      <TierBadge tier={c.tierElle} size="sm" />
                    </span>
                  </span>
                </summary>
                <div className="space-y-3 px-3 pb-3 text-[14px] leading-snug">
                  <div>
                    <p className="label flex items-center gap-1">
                      <Sparkles size={12} /> Plan de jeu
                    </p>
                    <ul className="space-y-1.5">
                      {c.plan.map((t) => (
                        <li key={t} className="flex gap-2 text-ink-2">
                          <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-gold" />
                          {t}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="rounded-2xl border border-gold/30 bg-gold/10 p-2.5">
                    <p className="label flex items-center gap-1 text-gold">
                      <Swords size={12} /> Ordre de pick
                    </p>
                    <p className="text-ink-2">{c.pickText}</p>
                  </div>
                  {c.bans.length > 0 && (
                    <div>
                      <p className="label flex items-center gap-1">
                        <Ban size={12} /> À bannir en priorité
                      </p>
                      <div className="flex flex-wrap gap-2">
                        {c.bans.map((b) => (
                          <Link key={b.slug} href={`/heros/${b.slug}`} className="flex items-center gap-1.5 rounded-full bg-bad/15 py-1 pl-1 pr-3 text-sm">
                            <HeroAvatar hero={b} size={24} /> {b.name}
                          </Link>
                        ))}
                      </div>
                    </div>
                  )}
                  {c.record && (
                    <p className="text-xs text-muted">
                      Vos parties ensemble : {c.record.wins} V / {c.record.games - c.record.wins} D
                    </p>
                  )}
                </div>
              </details>
            </li>
          ))}
        </ul>
        {!combos.length && (
          <p className="text-sm text-muted">
            {laneMoi && laneMoi === laneElle ? "Vous ne pouvez pas jouer la même lane : choisissez deux lanes différentes." : "Aucune paire pour ces lanes : ajoutez des héros à vos pools dans ces lanes (plus bas)."}
          </p>
        )}
      </Card>

      {learn.length > 0 && (
        <Card title="Héros à apprendre" subtitle="Forts dans la méta et faits pour aller avec ce que l'autre joue déjà">
          {(["moi", "elle"] as const).map((who) => {
            const list = learn.filter((l) => l.who === who);
            if (!list.length) return null;
            return (
              <div key={who} className="mb-3 last:mb-0">
                <p className={clsx("mb-1.5 flex items-center gap-1 text-xs font-bold uppercase tracking-wider", who === "moi" ? "text-primary" : "text-[#e66767]")}>
                  <GraduationCap size={14} /> Pour {nom(who)}
                </p>
                <ul className="space-y-2">
                  {list.map((l) => (
                    <li key={l.hero.slug} className="flex gap-2.5">
                      <Link href={`/heros/${l.hero.slug}`} className="shrink-0">
                        <HeroAvatar hero={l.hero} size={40} />
                      </Link>
                      <span className="min-w-0 text-sm">
                        <b>{l.hero.name}</b> <span className="text-xs text-muted">({LANE_FR[l.lane]})</span>
                        <span className="block text-xs text-ink-2">
                          Avec {l.partner.name} de {nom(who === "moi" ? "elle" : "moi")} · {l.why}
                        </span>
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </Card>
      )}
    </>
  );
}
