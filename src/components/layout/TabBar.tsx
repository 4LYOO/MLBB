"use client";
/**
 * BARRE D'ONGLETS « LIQUID GLASS » (style iOS 26 : FotMob, NBA…)
 *  - capsule de verre très translucide qui flotte au-dessus du contenu (flou + saturation) ;
 *  - une « lentille » de verre indique l'onglet actif et GLISSE d'un onglet à l'autre (effet ressort) ;
 *  - on peut poser le doigt sur la barre et le faire glisser : la lentille suit le doigt,
 *    l'onglet s'ouvre au relâchement.
 */
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { TABS, isActive } from "./nav";

export function TabBar() {
  const path = usePathname();
  const router = useRouter();
  const barRef = useRef<HTMLDivElement>(null);
  // -1 : page du menu « Plus » (aucun onglet actif, la lentille est masquée)
  const active = TABS.findIndex((t) => isActive(path, t.href));
  // Pendant un glissement du doigt : position (0..4, décimale) de la lentille ; null sinon.
  const [drag, setDrag] = useState<number | null>(null);
  const start = useRef<{ x: number; y: number; moved: boolean } | null>(null);
  const suppressClick = useRef(false);

  // Précharge les onglets pour un changement instantané.
  useEffect(() => {
    TABS.forEach((t) => router.prefetch(t.href));
  }, [router]);

  const indexAt = (clientX: number) => {
    const r = barRef.current!.getBoundingClientRect();
    const pos = ((clientX - r.left) / r.width) * TABS.length - 0.5;
    return Math.max(0, Math.min(TABS.length - 1, pos));
  };

  const onDown = (e: React.PointerEvent) => {
    start.current = { x: e.clientX, y: e.clientY, moved: false };
  };
  const onMove = (e: React.PointerEvent) => {
    const s = start.current;
    if (!s) return;
    if (!s.moved) {
      const dx = Math.abs(e.clientX - s.x);
      const dy = Math.abs(e.clientY - s.y);
      if (dx < 8) {
        if (dy > 12) start.current = null; // geste vertical : ce n'est pas un glissement de la barre
        return;
      }
      s.moved = true;
      barRef.current?.setPointerCapture(e.pointerId);
    }
    setDrag(indexAt(e.clientX));
  };
  const onUp = (e: React.PointerEvent) => {
    const s = start.current;
    start.current = null;
    if (!s?.moved) return; // simple tap : le lien s'en charge
    const i = Math.round(indexAt(e.clientX));
    setDrag(null);
    suppressClick.current = true; // évite le « clic » qui suit le glissement
    setTimeout(() => (suppressClick.current = false), 50);
    if (i !== active) router.push(TABS[i].href);
  };
  const onCancel = () => {
    start.current = null;
    setDrag(null);
  };

  const pos = drag ?? Math.max(0, active);
  const lensHidden = drag == null && active < 0;
  return (
    <nav className="tabbar fixed inset-x-0 z-40 mx-auto max-w-md px-4 lg:hidden" aria-label="Onglets">
      <div
        ref={barRef}
        className="liquid-glass relative grid h-[62px] touch-none select-none grid-cols-5 rounded-full p-1"
        onPointerDown={onDown}
        onPointerMove={onMove}
        onPointerUp={onUp}
        onPointerCancel={onCancel}
      >
        {/* Lentille de verre de l'onglet actif : glisse avec un léger rebond */}
        <span
          aria-hidden
          className={clsx("lens pointer-events-none absolute inset-y-1 left-1 rounded-full", drag != null && "lens-dragging")}
          style={{ width: `calc((100% - 0.5rem) / ${TABS.length})`, transform: `translateX(${pos * 100}%) scale(${drag != null ? 1.08 : 1})`, opacity: lensHidden ? 0 : 1 }}
        />
        {TABS.map(({ href, short, icon: Icon }, i) => {
          const on = !lensHidden && Math.round(pos) === i;
          return (
            <Link
              key={href}
              href={href}
              aria-current={i === active ? "page" : undefined}
              onClick={(e) => suppressClick.current && e.preventDefault()}
              draggable={false}
              className={clsx("relative z-10 flex flex-col items-center justify-center gap-0.5 rounded-full text-[10px] font-semibold transition-colors duration-200", on ? "text-gold" : "text-ink/85")}
            >
              <Icon size={23} strokeWidth={on ? 2.3 : 1.8} className={clsx("transition-transform duration-200", on && "scale-110")} />
              {short}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
