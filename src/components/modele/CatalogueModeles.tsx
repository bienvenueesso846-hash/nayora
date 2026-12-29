"use client";

import { Description } from "./Description";
import { useEffect, useRef, useState } from "react";
import { LIBELLE_APPAREIL, LIBELLE_CONTENU, LIBELLE_COULEUR } from "@/modules/modele/domain/modele";
import type { ModeleVue } from "@/modules/modele/infrastructure/modeles";
import { AcheterModele } from "./AcheterModele";

const image = (id: string) => `/api/modeles/apercu/${id}`;

/** Catalogue des modèles : un clic sur une carte fait apparaître sa démo en bas de la page. */
export function CatalogueModeles({ modeles, initial, paiementOuvert }: { modeles: readonly ModeleVue[]; initial?: string; paiementOuvert: boolean }) {
  const [slug, setSlug] = useState<string | null>(modeles.some((m) => m.slug === initial) ? (initial ?? null) : null);
  const [page, setPage] = useState(0);
  const demo = useRef<HTMLElement>(null);
  const choisi = modeles.find((m) => m.slug === slug) ?? null;

  function choisir(s: string) {
    setSlug(s);
    setPage(0);
    window.history.replaceState(null, "", `?m=${encodeURIComponent(s)}`);
  }

  useEffect(() => {
    if (slug && demo.current) demo.current.scrollIntoView({ behavior: "smooth", block: "start" });
  }, [slug]);

  const apercu = choisi ? choisi.apercus[Math.min(page, choisi.apercus.length - 1)] : undefined;

  return (
    <>
      <div className="grille" role="list">
        {modeles.map((m) => {
          const premiere = m.apercus[0];
          return (
            <button key={m.id} type="button" role="listitem" className="carte modele" aria-pressed={m.slug === slug} data-actif={m.slug === slug} onClick={() => choisir(m.slug)}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              {premiere ? <img src={image(premiere.id)} alt="" loading="lazy" className="vignette" /> : null}
              <b>{m.titre}</b>
              <span className="petit">{LIBELLE_APPAREIL[m.appareil]} · {LIBELLE_CONTENU[m.contenu]} · {LIBELLE_COULEUR[m.couleur]}</span>
              <span className="prix">{m.prixFcfa.toLocaleString("fr-FR")} FCFA</span>
              <span className="petit">Voir la démo ↓</span>
            </button>
          );
        })}
      </div>

      <section id="demo" ref={demo} aria-live="polite" className="demo">
        {choisi ? (
          <>
            <p className="sur">Démo</p>
            <h2>{choisi.titre}</h2>
            {choisi.description ? <Description texte={choisi.description} /> : null}
            {choisi.apercus.length > 0 ? (
              <>
                <div className="onglets" role="tablist" aria-label="Pages du modèle">
                  {choisi.apercus.map((a, i) => (
                    <button key={a.id} type="button" role="tab" aria-selected={i === page} className="onglet" data-actif={i === page} onClick={() => setPage(i)}>
                      {a.legende}
                    </button>
                  ))}
                </div>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                {apercu ? <img key={apercu.id} src={image(apercu.id)} alt={`${choisi.titre} : ${apercu.legende}`} className="grande" /> : null}
              </>
            ) : null}
            <div className="avis" data-ton="attente">
              <b>Vous recevez en un seul téléchargement :</b> le fichier démo (données fictives), le fichier vierge à votre nom, et le guide PDF d&apos;une page. Fonctionne sur Excel et Google Sheets.
            </div>
            <p className="prix">{choisi.prixFcfa.toLocaleString("fr-FR")} FCFA</p>
            <AcheterModele slug={choisi.slug} titre={choisi.titre} prixFcfa={choisi.prixFcfa} ouvert={paiementOuvert} />
          </>
        ) : (
          <p className="petit">Choisissez un modèle ci-dessus : sa démo s&apos;affiche ici.</p>
        )}
      </section>
    </>
  );
}
