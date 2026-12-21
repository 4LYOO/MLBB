"use client";
import { parsePeriod, parseRank } from "@/lib/data/views";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Bookmark, X } from "lucide-react";
import { PERIODS, PERIOD_FR, RANKS, RANK_FR } from "@/lib/domain";
import { personal, usePersonal } from "@/lib/client/store";

/** Filtres rang / période synchronisés avec l'URL + préréglages sauvegardés (stockés sur l'appareil). */
export function RankPeriodFilter({ available, page }: { available: { rank: string; period: string }[]; page: string }) {
  const router = useRouter();
  const path = usePathname();
  const sp = useSearchParams();
  // Sans choix dans l'adresse : le rang par défaut de l'appli (Mythical Glory+), comme les données affichées.
  const rank = parseRank(sp.get("rank"));
  const period = parsePeriod(sp.get("period"));
  const saved = usePersonal().filters.filter((f) => f.page === page);
  const has = (r: string, p: string) => available.some((a) => a.rank === r && a.period === p);

  const set = (k: string, v: string) => {
    const q = new URLSearchParams(sp.toString());
    q.set(k, v);
    router.push(`${path}?${q.toString()}`, { scroll: false });
  };
  const save = () => {
    const name = prompt("Nom du filtre :", `${RANK_FR[rank as keyof typeof RANK_FR] ?? rank} · ${PERIOD_FR[period as keyof typeof PERIOD_FR] ?? period}`);
    if (name) personal.saveFilter(page, name, Object.fromEntries(sp.entries()));
  };
  const remove = (id: number) => personal.deleteFilter(id);

  return (
    <div className="grid grid-cols-[1fr_1fr_auto] items-end gap-2 sm:flex sm:flex-wrap">
      <label className="sm:min-w-40">
        <span className="label">Rang</span>
        <select className="input" value={rank} onChange={(e) => set("rank", e.target.value)}>
          {RANKS.map((r) => (
            <option key={r} value={r}>
              {RANK_FR[r]}
              {available.some((a) => a.rank === r) ? "" : " (indisponible)"}
            </option>
          ))}
        </select>
      </label>
      <label className="sm:min-w-32">
        <span className="label">Période</span>
        <select className="input" value={period} onChange={(e) => set("period", e.target.value)}>
          {PERIODS.map((p) => (
            <option key={p} value={p}>
              {PERIOD_FR[p]}
              {has(rank, p) ? "" : " (indisponible)"}
            </option>
          ))}
        </select>
      </label>
      <button className="btn-ghost" onClick={save} title="Sauvegarder ce filtre">
        <Bookmark size={16} /> <span className="hidden sm:inline">Sauver</span>
      </button>
      {saved.length > 0 && (
        <div className="col-span-3 flex flex-wrap gap-1.5">
          {saved.map((s) => (
            <span key={s.id} className="chip">
              <button onClick={() => router.push(`${path}?${new URLSearchParams(s.params).toString()}`, { scroll: false })} className="hover:text-ink">
                {s.name}
              </button>
              <button onClick={() => remove(s.id)} aria-label={`Supprimer ${s.name}`}>
                <X size={12} />
              </button>
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
