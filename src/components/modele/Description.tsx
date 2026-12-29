import type { ReactNode } from "react";

/** Premier paragraphe d'une description : l'accroche, utilisée sur les cartes. */
export function accroche(texte: string): string {
  return texte.split(/\n\s*\n/)[0]?.trim() ?? "";
}

/**
 * Affiche une description longue écrite en texte simple :
 * « ## Titre » pour un intertitre, « • » pour une puce, une ligne vide entre deux paragraphes.
 */
export function Description({ texte }: { texte: string }) {
  const blocs: ReactNode[] = [];
  let puces: string[] = [];
  const viderPuces = () => {
    if (puces.length === 0) return;
    const l = puces;
    puces = [];
    blocs.push(<ul key={`u${blocs.length}`} className="desc-liste">{l.map((p, i) => <li key={i}>{p}</li>)}</ul>);
  };
  let premier = true;
  for (const brute of texte.split("\n")) {
    const ligne = brute.trim();
    if (!ligne) { viderPuces(); continue; }
    if (ligne.startsWith("• ") || ligne.startsWith("- ")) { puces.push(ligne.slice(2).trim()); continue; }
    viderPuces();
    if (ligne.startsWith("## ")) blocs.push(<h3 key={`h${blocs.length}`} className="desc-titre">{ligne.slice(3)}</h3>);
    else {
      blocs.push(<p key={`p${blocs.length}`} className={premier ? "chapo" : "desc-texte"}>{ligne}</p>);
      premier = false;
    }
  }
  viderPuces();
  return <div className="desc">{blocs}</div>;
}
