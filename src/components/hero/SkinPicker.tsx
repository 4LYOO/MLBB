"use client";
/**
 * CHOIX DU SKIN AFFICHÉ pour un héros (partout dans l'appli) :
 *  - portrait par défaut ;
 *  - illustration du héros (mlbb.io / site officiel), si disponible ;
 *  - ta propre image : une capture de ton skin dans le jeu, recadrée ici (zoom + position).
 * L'image recadrée est petite (≈ 20 Ko) et reste sur le téléphone.
 */
import { useEffect, useRef, useState } from "react";
import clsx from "clsx";
import { ImagePlus, Palette } from "lucide-react";
import { HeroAvatar } from "@/components/ui";
import { Sheet } from "@/components/ui/Sheet";
import { personal, usePersonal } from "@/lib/client/store";
import type { Hero } from "@/lib/domain";

/** Recadre une image en carré (zoom 1–3, position −1..1) et la réduit à 256 px (JPEG). */
async function cropSquare(img: HTMLImageElement, zoom: number, dx: number, dy: number): Promise<string> {
  const side = Math.min(img.naturalWidth, img.naturalHeight) / zoom;
  const cx = img.naturalWidth / 2 + (dx * (img.naturalWidth - side)) / 2;
  const cy = img.naturalHeight / 2 + (dy * (img.naturalHeight - side)) / 2;
  const c = document.createElement("canvas");
  c.width = c.height = 256;
  c.getContext("2d")!.drawImage(img, cx - side / 2, cy - side / 2, side, side, 0, 0, 256, 256);
  return c.toDataURL("image/jpeg", 0.82);
}

export function SkinPicker({ hero, artwork }: { hero: Hero; artwork?: string | null }) {
  const me = usePersonal();
  const current = me.prefs.skins?.[hero.slug] ?? null;
  const [open, setOpen] = useState(false);
  const [src, setSrc] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1.4);
  const [dx, setDx] = useState(0);
  const [dy, setDy] = useState(-0.4);
  const [preview, setPreview] = useState<string | null>(null);
  const imgRef = useRef<HTMLImageElement | null>(null);
  const defaultUrl = hero.defaultPortraitUrl ?? (current ? null : hero.portraitUrl);

  // Aperçu du recadrage
  useEffect(() => {
    if (!src) return;
    const img = new Image();
    img.onload = async () => {
      imgRef.current = img;
      setPreview(await cropSquare(img, zoom, dx, dy));
    };
    img.src = src;
  }, [src, zoom, dx, dy]);

  const choose = (url: string | null) => {
    personal.setSkin(hero.slug, url);
    setOpen(false);
    setSrc(null);
  };

  return (
    <>
      <button className="btn-ghost min-h-10 px-3 text-sm" onClick={() => setOpen(true)}>
        <Palette size={16} /> Skin
      </button>
      {open && (
        <Sheet title={`Skin de ${hero.name}`} onClose={() => (setOpen(false), setSrc(null))}>
          <p className="text-sm text-muted">Le skin choisi s&apos;affiche partout dans l&apos;appli (draft, duo, stats…). Il est enregistré sur ce téléphone.</p>
          <div className="grid grid-cols-3 gap-2">
            <button onClick={() => choose(null)} className={clsx("card flex flex-col items-center gap-1.5 p-2 text-xs", !current && "ring-2 ring-gold")}>
              <HeroAvatar hero={{ ...hero, portraitUrl: defaultUrl ?? hero.portraitUrl }} size={64} />
              Portrait
            </button>
            {artwork && (
              <button onClick={() => choose(artwork)} className={clsx("card flex flex-col items-center gap-1.5 p-2 text-xs", current === artwork && "ring-2 ring-gold")}>
                <HeroAvatar hero={{ ...hero, portraitUrl: artwork }} size={64} />
                Illustration
              </button>
            )}
            {current && current.startsWith("data:") && (
              <button onClick={() => setOpen(false)} className="card flex flex-col items-center gap-1.5 p-2 text-xs ring-2 ring-gold">
                <HeroAvatar hero={{ ...hero, portraitUrl: current }} size={64} />
                Mon image
              </button>
            )}
          </div>

          <section className="card space-y-3 p-3">
            <p className="font-semibold">Ton skin à toi</p>
            <p className="text-xs text-muted">Fais une capture de ton skin dans le jeu (écran Collection ou avant une partie), choisis-la ici puis cadre le visage.</p>
            <label className="btn-primary min-h-12 w-full cursor-pointer">
              <ImagePlus size={18} /> Choisir une image
              <input
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (!f) return;
                  const r = new FileReader();
                  r.onload = () => setSrc(String(r.result));
                  r.readAsDataURL(f);
                }}
              />
            </label>
            {src && (
              <>
                <div className="flex justify-center">{preview && <HeroAvatar hero={{ ...hero, portraitUrl: preview }} size={140} />}</div>
                {(
                  [
                    ["Zoom", zoom, setZoom, 1, 4],
                    ["Gauche ↔ droite", dx, setDx, -1, 1],
                    ["Haut ↕ bas", dy, setDy, -1, 1],
                  ] as const
                ).map(([label, v, set, min, max]) => (
                  <label key={label} className="block">
                    <span className="label">{label}</span>
                    <input type="range" min={min} max={max} step={0.01} value={v} onChange={(e) => set(Number(e.target.value))} className="w-full accent-[var(--color-gold)]" data-no-swipe />
                  </label>
                ))}
                <button className="btn-gold min-h-12 w-full" disabled={!preview} onClick={() => preview && choose(preview)}>
                  Utiliser cette image
                </button>
              </>
            )}
          </section>
        </Sheet>
      )}
    </>
  );
}
