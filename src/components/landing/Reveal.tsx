"use client";

import { useEffect, useRef, useState, type ReactNode } from "react";

/**
 * Révélation au défilement.
 *
 * Pourquoi un îlot client et pas une bibliothèque d'animation : la page doit
 * rester sous 500 Ko sur un réseau 3G. Ici, c'est un IntersectionObserver et une
 * classe CSS — quelques centaines d'octets pour un effet qui se remarque.
 *
 * `delay` sert à décaler les cartes d'une grille : c'est ce décalage qui donne
 * l'impression d'un ensemble qui se pose, au lieu de dix blocs qui clignotent.
 */
export function Reveal({
  children,
  delay = 0,
  as: Tag = "div",
  className = "",
}: {
  children: ReactNode;
  delay?: number;
  as?: "div" | "figure" | "section" | "li";
  className?: string;
}) {
  const ref = useRef<HTMLDivElement | null>(null);
  const [shown, setShown] = useState(false);

  useEffect(() => {
    const node = ref.current;
    if (!node) return;

    if (typeof IntersectionObserver === "undefined") {
      setShown(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) {
            setShown(true);
            observer.disconnect();
          }
        }
      },
      { rootMargin: "-8% 0px -12% 0px", threshold: 0.05 },
    );

    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  return (
    <Tag
      ref={ref as never}
      className={`reveal ${shown ? "is-in" : ""} ${className}`.trim()}
      style={{ transitionDelay: shown ? `${delay}ms` : "0ms" }}
    >
      {children}
    </Tag>
  );
}
