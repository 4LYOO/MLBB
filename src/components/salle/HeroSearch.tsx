"use client";
/** Choix de héros : suggestions + recherche, sélection limitée (n héros maximum). */
import { useMemo, useState } from "react";
import clsx from "clsx";
import { Search, X } from "lucide-react";
import { HeroAvatar } from "@/components/ui";
import type { Hero } from "@/lib/domain";

export function HeroSearch({ heroes, selected, onChange, max, suggestions = [], placeholder = "Chercher un héros…" }: { heroes: Hero[]; selected: string[]; onChange: (s: string[]) => void; max: number; suggestions?: string[]; placeholder?: string }) {
  const [q, setQ] = useState("");
  const idx = useMemo(() => new Map(heroes.map((h) => [h.slug, h])), [heroes]);
  const found = q.trim().length >= 2 ? heroes.filter((h) => h.name.toLowerCase().includes(q.trim().toLowerCase())).slice(0, 8) : suggestions.map((s) => idx.get(s)).filter((h): h is Hero => !!h).slice(0, 10);
  const toggle = (s: string) => {
    if (selected.includes(s)) onChange(selected.filter((x) => x !== s));
    else if (selected.length < max) onChange([...selected, s]);
    setQ("");
  };
  return (
    <div className="space-y-2">
      {selected.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {selected.map((s) => {
            const h = idx.get(s);
            return (
              <button key={s} onClick={() => toggle(s)} className="flex items-center gap-1.5 rounded-full border border-gold/50 bg-gold/15 py-1 pl-1 pr-2.5 text-sm">
                {h && <HeroAvatar hero={h} size={26} />} {h?.name ?? s} <X size={13} className="text-muted" />
              </button>
            );
          })}
        </div>
      )}
      {selected.length < max && (
        <>
          <label className="flex items-center gap-2 rounded-2xl bg-white/5 px-3">
            <Search size={16} className="text-muted" />
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={placeholder} className="min-h-11 flex-1 bg-transparent text-[16px] outline-none" />
          </label>
          <div className="no-scrollbar flex gap-2 overflow-x-auto pb-1">
            {found
              .filter((h) => !selected.includes(h.slug))
              .map((h) => (
                <button key={h.slug} onClick={() => toggle(h.slug)} className={clsx("flex w-16 shrink-0 flex-col items-center gap-1 rounded-xl p-1 opacity-90")}>
                  <HeroAvatar hero={h} size={42} />
                  <span className="w-full truncate text-center text-[11px]">{h.name}</span>
                </button>
              ))}
          </div>
        </>
      )}
    </div>
  );
}
