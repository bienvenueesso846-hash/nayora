import { analyser, type Analyse, type Grille } from "../domain/perception";
import { composer, type Brief, type Direction } from "../domain/composition";
import { corriger, type Essai, type Probleme } from "../domain/qualite";
import { empreinte, rendre, type Doc } from "../domain/document";

export const DIRECTIONS: Direction[] = ["editorial", "commercial", "contemporain"];

export interface Proposition {
  direction: Direction;
  nom: string;
  justification: string[];
  doc: Doc;
  svg: string;
  essais: Essai[];
  problemes: Probleme[];
  /** Aucune erreur ni point critique après correction. Ne dit rien de la beauté : voir le rapport. */
  livrable: boolean;
}

export interface Production {
  analyse: Analyse;
  propositions: Proposition[];
}

/** Empreinte d'une grille de pixels : identifiant stable de la photo analysée. */
export function empreinteGrille(rgba: ArrayLike<number>): string {
  let s = "";
  for (let i = 0; i < rgba.length; i += 7) s += String.fromCharCode(48 + ((rgba[i] ?? 0) >> 2));
  return empreinte(s).slice(0, 12);
}

/** Analyse la photo puis compose, corrige et dessine les trois propositions. Fonction pure et déterministe. */
export function produire(grille: Grille, photoUrl: string, brief: Brief, graine = 0): Production {
  const analyse = analyser(grille);
  const propositions = DIRECTIONS.map((direction): Proposition => {
    const doc = composer(direction, brief, analyse, grille.sha, "photo", graine);
    const r = corriger(doc, analyse, grille, brief);
    return {
      direction,
      nom: doc.meta.direction.nom,
      justification: doc.meta.direction.justification,
      doc,
      svg: rendre(doc, { [grille.sha]: photoUrl }),
      essais: r.essais,
      problemes: r.final,
      livrable: r.livrable,
    };
  });
  return { analyse, propositions };
}
