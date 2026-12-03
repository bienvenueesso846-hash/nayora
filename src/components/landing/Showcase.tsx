"use client";

import { useEffect, useRef, useState } from "react";

/**
 * Vitrine animée : quatre documents qui se remplacent toutes les 3,8 secondes.
 *
 * Le mouvement est volontairement lent et régulier — c'est un défilé, pas une
 * publicité. `prefers-reduced-motion` fige la vitrine sur le premier document
 * au lieu de la désactiver : le contenu reste, seul le déplacement s'arrête.
 */

type Slide = {
  src: string;
  type: string;
  metier: string;
  fait: string;
};

const SLIDES: Slide[] = [
  {
    src: "/preuves/magazine-720.webp",
    type: "Magazine",
    metier: "Maison Truffaut",
    fait: "Treize pages, sommaire paginé, aucune page vide.",
  },
  {
    src: "/preuves/catalogue-720.webp",
    type: "Catalogue",
    metier: "Boutique",
    fait: "Grille régulière, références et prix alignés.",
  },
  {
    src: "/preuves/affiche-720.webp",
    type: "Affiche",
    metier: "Événement",
    fait: "Lisible à trois mètres, composée en A2.",
  },
  {
    src: "/preuves/carrousel-720.webp",
    type: "Carrousel",
    metier: "Beauté",
    fait: "Six vignettes 4:5, export PNG, PDF et animé.",
  },
];

export function Showcase() {
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const reduced = useRef(false);

  useEffect(() => {
    if (typeof window === "undefined") return;
    reduced.current = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduced.current) return;

    const timer = window.setInterval(() => {
      if (!paused) setActive((current) => (current + 1) % SLIDES.length);
    }, 3800);

    return () => window.clearInterval(timer);
  }, [paused]);

  return (
    <div
      className="vitrine"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div className="vitrine-scene">
        {SLIDES.map((slide, index) => {
          const offset = (index - active + SLIDES.length) % SLIDES.length;
          const state = offset === 0 ? "is-active" : offset === 1 ? "is-next" : offset === SLIDES.length - 1 ? "is-prev" : "is-hidden";
          return (
            <figure key={slide.src} className={`vitrine-card ${state}`} aria-hidden={offset !== 0}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={slide.src} alt={`${slide.type} — ${slide.metier}`} width={720} height={1018} loading="lazy" />
            </figure>
          );
        })}
      </div>

      <div className="vitrine-meta">
        <p className="kicker gold">{SLIDES[active]?.type}</p>
        <p className="vitrine-metier">{SLIDES[active]?.metier}</p>
        <p className="vitrine-fait">{SLIDES[active]?.fait}</p>
        <div className="vitrine-dots">
          {SLIDES.map((slide, index) => (
            <button
              key={slide.src}
              type="button"
              aria-label={`Voir ${slide.type}`}
              aria-current={index === active}
              className={index === active ? "on" : ""}
              onClick={() => setActive(index)}
            />
          ))}
        </div>
      </div>
    </div>
  );
}
