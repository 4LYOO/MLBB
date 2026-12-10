/**
 * Raccourcis vers les pages utiles en partie et en draft (sinon rangées dans le menu ⋯) :
 * tier list du patch, aide-mémoire, nouveautés du patch.
 */
import Link from "next/link";
import { AlarmClock, Crown, Sparkles } from "lucide-react";
import clsx from "clsx";
import { HEROES_META } from "@/data/reference/heroes";

const LINKS = [
  { href: "/meta", label: "Tier list", sub: "du patch", icon: Crown, color: "#f7c948" },
  { href: "/aide", label: "Aide-mémoire", sub: "en partie", icon: AlarmClock, color: "#6b8cff" },
  { href: "/nouveautes", label: "Nouveautés", sub: `patch ${HEROES_META.patch}`, icon: Sparkles, color: "#3ddc97" },
];

export function Shortcuts({ compact = false }: { compact?: boolean }) {
  return (
    <nav className={clsx("grid grid-cols-3", compact ? "gap-1.5" : "gap-2")} aria-label="Raccourcis">
      {LINKS.map(({ href, label, sub, icon: Icon, color }) => (
        <Link key={href} href={href} className={clsx("card flex items-center gap-2 rounded-[20px]", compact ? "min-h-11 px-2.5" : "min-h-14 px-3")}>
          <Icon size={compact ? 16 : 20} style={{ color }} className="shrink-0" />
          <span className="min-w-0 leading-tight">
            <span className={clsx("block truncate font-semibold", compact ? "text-[12px]" : "text-sm")}>{label}</span>
            {!compact && <span className="block truncate text-[11px] text-muted">{sub}</span>}
          </span>
        </Link>
      ))}
    </nav>
  );
}
