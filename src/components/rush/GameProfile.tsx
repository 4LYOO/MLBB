"use client";
/**
 * PROFIL DU JEU — chiffres importés par capture (écrans « Statistiques » et « Héros favoris »).
 *  - dernier relevé Saison actuelle / Toutes saisons, avec l'évolution depuis le relevé précédent ;
 *  - quelques indicateurs calculés (part de MVP, MVP en défaite) ;
 *  - stats par héros du jeu (saison ou toutes saisons).
 */
import { useMemo, useState } from "react";
import Link from "next/link";
import clsx from "clsx";
import { X } from "lucide-react";
import { HeroAvatar } from "@/components/ui";
import { personal, usePersonal, type Player, type ProfileReleve } from "@/lib/client/store";
import { PROFILE_STATS_FR } from "@/lib/engine/ocr";
import type { Hero } from "@/lib/domain";

const fr = (v: number, d = 0) => v.toLocaleString("fr-FR", { maximumFractionDigits: d });
const date = (iso: string) => new Date(iso).toLocaleDateString("fr-FR", { day: "2-digit", month: "2-digit" });
const wrColor = (wr: number) => (wr >= 55 ? "text-good" : wr < 48 ? "text-bad" : "text-ink");

function Delta({ now, before, unit = "", digits = 0 }: { now?: number | null; before?: number | null; unit?: string; digits?: number }) {
  if (now == null || before == null || now === before) return null;
  const d = now - before;
  return (
    <span className={clsx("text-[11px] font-semibold", d > 0 ? "text-good" : "text-bad")}>
      {d > 0 ? "+" : ""}
      {fr(d, digits)}
      {unit}
    </span>
  );
}

export function GameProfile({ who, heroes }: { who: Player["id"]; heroes: Hero[] }) {
  const me = usePersonal();
  const p = me.players.find((x) => x.id === who);
  const idx = useMemo(() => new Map(heroes.map((h) => [h.slug, h])), [heroes]);
  const [scope, setScope] = useState<"saison" | "total">("saison");
  const releves = (p?.releves ?? []).filter((r) => r.scope === scope);
  const last: ProfileReleve | undefined = releves.at(-1);
  const prev: ProfileReleve | undefined = releves.at(-2);
  const s = last?.stats ?? {};
  const heroStats = Object.entries((scope === "saison" ? p?.heroStatsSaison : p?.heroStats) ?? {}).sort((a, b) => (b[1].matches ?? 0) - (a[1].matches ?? 0));
  if (!p || (!(p.releves ?? []).length && !Object.keys(p.heroStats ?? {}).length && !Object.keys(p.heroStatsSaison ?? {}).length)) return null;

  // Indicateurs calculés à partir du relevé
  const parties = s.parties ?? null;
  const wins = parties != null && s.winRate != null ? Math.round((parties * s.winRate) / 100) : null;
  const mvpRate = parties && s.mvp != null ? (s.mvp / parties) * 100 : null;
  const mvpLossShare = s.mvp && s.mvpPerdant != null ? (s.mvpPerdant / s.mvp) * 100 : null;
  // Parties jouées depuis le relevé précédent (même onglet) et leur taux de victoire
  const between =
    last && prev && last.stats.parties != null && prev.stats.parties != null && last.stats.winRate != null && prev.stats.winRate != null && last.stats.parties > prev.stats.parties
      ? (() => {
          const g = last.stats.parties! - prev.stats.parties!;
          const w = (last.stats.parties! * last.stats.winRate!) / 100 - (prev.stats.parties! * prev.stats.winRate!) / 100;
          return { g, wr: Math.max(0, Math.min(100, (w / g) * 100)) };
        })()
      : null;

  return (
    <section className="card space-y-3 p-3">
      <div className="flex items-center gap-2">
        <p className="label mb-0 flex-1">Profil du jeu · {p.nom}</p>
        <div className="flex rounded-full bg-white/5 p-0.5 text-xs">
          {(["saison", "total"] as const).map((x) => (
            <button key={x} onClick={() => setScope(x)} className={clsx("min-h-8 rounded-full px-2.5", scope === x ? "glass-pill font-semibold" : "text-muted")}>
              {x === "saison" ? "Saison" : "Toutes"}
            </button>
          ))}
        </div>
      </div>

      {last ? (
        <>
          <div className="grid grid-cols-3 gap-2 text-center">
            <div>
              <p className="text-[26px] font-bold leading-none tabular-nums">{parties != null ? fr(parties) : "—"}</p>
              <p className="text-[11px] text-muted">Parties</p>
              <Delta now={parties} before={prev?.stats.parties} />
            </div>
            <div>
              <p className={clsx("text-[26px] font-bold leading-none tabular-nums", s.winRate != null && wrColor(s.winRate))}>{s.winRate != null ? `${fr(s.winRate, 2)} %` : "—"}</p>
              <p className="text-[11px] text-muted">Victoires</p>
              <Delta now={s.winRate} before={prev?.stats.winRate} unit=" pt" digits={2} />
            </div>
            <div>
              <p className="text-[26px] font-bold leading-none tabular-nums text-gold">{s.mvp ?? "—"}</p>
              <p className="text-[11px] text-muted">MVP</p>
              <Delta now={s.mvp} before={prev?.stats.mvp} />
            </div>
          </div>
          <ul className="space-y-1 text-sm text-ink-2">
            {wins != null && <li>≈ {fr(wins)} victoires et {fr(parties! - wins)} défaites.</li>}
            {mvpRate != null && <li>MVP dans {fr(mvpRate, 1)} % des parties{mvpLossShare != null && ` · dont ${fr(mvpLossShare, 0)} % en défaite (tu portes l'équipe même quand elle perd)`}.</li>}
            {between && (
              <li className={wrColor(between.wr)}>
                Depuis le relevé du {date(prev!.at)} : {between.g} partie(s), ≈ {fr(between.wr, 0)} % de victoires.
              </li>
            )}
          </ul>
          <details>
            <summary className="cursor-pointer list-none text-xs text-primary [&::-webkit-details-marker]:hidden">Tous les chiffres du relevé du {date(last.at)} ›</summary>
            <dl className="mt-2 grid grid-cols-2 gap-x-3 gap-y-1 text-xs">
              {Object.entries(PROFILE_STATS_FR).map(([k, label]) =>
                s[k] != null ? (
                  <div key={k} className="flex justify-between gap-2">
                    <dt className="truncate text-muted">{label}</dt>
                    <dd className="tabular-nums">{fr(s[k]!, 2)}</dd>
                  </div>
                ) : null,
              )}
            </dl>
            <button className="mt-2 text-[11px] text-bad" onClick={() => confirm("Supprimer ce relevé ?") && personal.deleteProfileStats(who, last.at)}>
              Supprimer ce relevé
            </button>
          </details>
        </>
      ) : (
        <p className="text-xs text-muted">Pas encore de relevé « {scope === "saison" ? "Saison actuelle" : "Toutes saisons"} » : importe une capture de l&apos;écran Statistiques.</p>
      )}

      {heroStats.length > 0 && (
        <div>
          <p className="label">Héros ({scope === "saison" ? "saison actuelle" : "toutes saisons"})</p>
          <ul className="space-y-2">
            {heroStats.slice(0, 12).map(([slug, st]) => {
              const h = idx.get(slug);
              return (
                <li key={slug} className="flex items-center gap-3">
                  <Link href={`/heros/${slug}`}>{h && <HeroAvatar hero={h} size={32} />}</Link>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate font-medium">{h?.name ?? slug}</span>
                    {st.power != null && <span className="block text-[10px] text-muted">Puissance {fr(st.power)}</span>}
                  </span>
                  <span className="text-xs text-muted">{st.matches ?? "?"} p.</span>
                  <span className={clsx("w-16 shrink-0 whitespace-nowrap text-right text-lg font-bold tabular-nums", st.winRate != null ? wrColor(st.winRate) : "text-muted")}>{st.winRate != null ? `${Math.round(st.winRate)} %` : "—"}</span>
                  <button className="text-muted" aria-label={`Retirer ${h?.name ?? slug}`} onClick={() => personal.removeHeroStat(who, slug, scope)}>
                    <X size={14} />
                  </button>
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </section>
  );
}
