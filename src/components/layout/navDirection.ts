/**
 * Sens de navigation pour l'animation d'entrée des pages :
 *  - onglet plus à droite, ou page plus « profonde » (ex. /heros → /heros/layla) : la page arrive par la droite ;
 *  - onglet plus à gauche, ou retour vers une page parente : la page arrive par la gauche ;
 *  - sinon : simple fondu.
 */
import { TABS, isActive } from "./nav";

let lastPath: string | null = null;
const clean = (p: string) => p.replace(/\/$/, "") || "/";
const tabIndex = (p: string) => TABS.findIndex((t) => isActive(p, t.href));
/** L'adresse est-elle directement un onglet (et pas une sous-page) ? */
export const isTabRoot = (p: string) => {
  const c = clean(p);
  return c === "/" || TABS.some((t) => t.href === c);
};

export function directionTo(path: string): "forward" | "back" | "none" {
  if (!lastPath) return "none";
  const a = clean(lastPath);
  const b = clean(path);
  if (a === b) return "none";
  if (b.startsWith(a + "/")) return "forward";
  if (a.startsWith(b + "/")) return "back";
  const ia = tabIndex(a);
  const ib = tabIndex(b);
  if (ia >= 0 && ib >= 0 && ia !== ib) return ib > ia ? "forward" : "back";
  return "none";
}
export const rememberPath = (path: string) => {
  lastPath = path;
};
