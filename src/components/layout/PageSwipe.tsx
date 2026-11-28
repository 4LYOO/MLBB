"use client";
/**
 * GLISSEMENT ENTRE LES PAGES (iPhone)
 *  - sur un onglet : glisser vers la gauche → onglet suivant, vers la droite → onglet précédent ;
 *  - sur une sous-page (fiche héros, coaching d'un rôle…) : glisser vers la droite → retour.
 * La page suit le doigt ; au relâchement elle part (et la suivante arrive) ou revient en place.
 * Ignoré dans les champs de saisie, les listes qui défilent horizontalement et les fenêtres ouvertes.
 */
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useRef } from "react";
import { TABS, isActive } from "./nav";
import { isTabRoot } from "./navDirection";

/** Le geste commence-t-il sur un élément qui a son propre glissement horizontal ? */
function blocked(target: EventTarget | null): boolean {
  let el = target instanceof Element ? target : null;
  if (!el) return true;
  if (el.closest("input, textarea, select, [contenteditable], [data-no-swipe], [role=dialog], .tabbar")) return true;
  if (document.querySelector("[role=dialog][aria-modal=true]")) return true;
  while (el && el !== document.body) {
    const s = getComputedStyle(el);
    if ((s.overflowX === "auto" || s.overflowX === "scroll") && el.scrollWidth > el.clientWidth + 2) return true;
    el = el.parentElement;
  }
  return false;
}

export function PageSwipe({ children }: { children: React.ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  const path = usePathname();
  const router = useRouter();
  const g = useRef<{ x: number; y: number; t: number; lock: "h" | "v" | null; dx: number } | null>(null);

  // Nouvelle page affichée : on remet l'enveloppe en place (la page arrive avec sa propre animation).
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.transition = "none";
    el.style.transform = "";
    el.style.opacity = "";
  }, [path]);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const W = () => window.innerWidth;
    /** Destination d'un glissement : onglet voisin, retour, ou rien. */
    const targetFor = (dx: number): string | "back" | null => {
      if (isTabRoot(path)) {
        const i = Math.max(0, TABS.findIndex((t) => isActive(path, t.href)));
        const j = dx < 0 ? i + 1 : i - 1;
        return TABS[j]?.href ?? null;
      }
      return dx > 0 ? "back" : null;
    };
    const set = (x: number, transition: string) => {
      el.style.transition = transition;
      el.style.transform = x ? `translate3d(${x}px,0,0)` : "";
      el.style.opacity = x ? String(1 - Math.min(0.5, (Math.abs(x) / W()) * 0.6)) : "";
    };

    const start = (e: TouchEvent) => {
      if (e.touches.length !== 1) return;
      const t = e.touches[0];
      // Les bords de l'écran restent au système (geste « retour » d'iOS).
      if (t.clientX < 18 || t.clientX > W() - 18 || blocked(e.target)) return;
      g.current = { x: t.clientX, y: t.clientY, t: Date.now(), lock: null, dx: 0 };
    };
    const move = (e: TouchEvent) => {
      const s = g.current;
      if (!s) return;
      const t = e.touches[0];
      const dx = t.clientX - s.x;
      const dy = t.clientY - s.y;
      if (!s.lock) {
        if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
        s.lock = Math.abs(dx) > Math.abs(dy) * 1.4 ? "h" : "v";
      }
      if (s.lock !== "h") return;
      // Pas de destination de ce côté : résistance élastique.
      s.dx = targetFor(dx) ? dx : dx * 0.25;
      set(s.dx, "none");
    };
    const end = () => {
      const s = g.current;
      g.current = null;
      if (!s || s.lock !== "h") return;
      const v = s.dx / Math.max(1, Date.now() - s.t); // px/ms
      const dest = targetFor(s.dx);
      if (dest && (Math.abs(s.dx) > W() * 0.28 || Math.abs(v) > 0.5)) {
        set(Math.sign(s.dx) * W(), "transform 0.18s cubic-bezier(0.4,0,1,1), opacity 0.18s");
        setTimeout(() => {
          if (dest === "back") {
            if (window.history.length > 1) router.back();
            else router.push(path.replace(/\/[^/]+\/?$/, "") || "/");
          } else router.push(dest);
        }, 150);
      } else set(0, "transform 0.35s cubic-bezier(0.34,1.36,0.5,1), opacity 0.25s");
    };
    el.addEventListener("touchstart", start, { passive: true });
    el.addEventListener("touchmove", move, { passive: true });
    el.addEventListener("touchend", end);
    el.addEventListener("touchcancel", end);
    return () => {
      el.removeEventListener("touchstart", start);
      el.removeEventListener("touchmove", move);
      el.removeEventListener("touchend", end);
      el.removeEventListener("touchcancel", end);
    };
  }, [path, router]);

  return (
    <div ref={ref} className="page-swipe">
      {children}
    </div>
  );
}
