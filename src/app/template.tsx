"use client";
/**
 * Enveloppe de chaque page : elle glisse depuis la droite ou la gauche selon le sens
 * de navigation (onglet suivant / précédent, sous-page / retour), sinon simple fondu.
 */
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { directionTo, rememberPath } from "@/components/layout/navDirection";

export default function Template({ children }: { children: React.ReactNode }) {
  const path = usePathname();
  const [dir] = useState(() => directionTo(path));
  useEffect(() => rememberPath(path), [path]);
  return <div className={dir === "forward" ? "animate-page-from-right" : dir === "back" ? "animate-page-from-left" : "animate-fade-in"}>{children}</div>;
}
