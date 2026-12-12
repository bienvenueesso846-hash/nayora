/**
 * Édition d'un document : opérations pures (le document d'entrée n'est jamais modifié) appliquées par
 * l'éditeur. Elles valent pour les quatre types d'objets (photo, texte, forme, trait), pas seulement le texte.
 * Chaque opération passe ensuite par le même contrôle qualité que la composition automatique.
 */
import type { Doc, Obj } from "./document";
import { bboxTexte } from "./qualite";

export type Rect = { x: number; y: number; w: number; h: number };
export type Coin = "nw" | "ne" | "sw" | "se";

export const trouver = (d: Doc, id: string): Obj | undefined => d.layers.flatMap((l) => l.objects).find((o) => o.id === id);

/** Rectangle englobant (hors rotation) : pour un texte, la zone réellement occupée par les lignes. */
export function rectDe(o: Obj): Rect {
  if (o.kind === "text") return bboxTexte(o);
  if (o.kind === "line") {
    const x = Math.min(o.x1, o.x2), y = Math.min(o.y1, o.y2);
    return { x, y, w: Math.abs(o.x2 - o.x1), h: Math.abs(o.y2 - o.y1) };
  }
  return { ...o.box };
}

/** Un objet est-il modifiable ? Les objets verrouillés (calque ou objet) ne le sont pas. */
export function modifiable(d: Doc, id: string): boolean {
  for (const l of d.layers) {
    const o = l.objects.find((x) => x.id === id);
    if (o) return !l.locked && !o.locked;
  }
  return false;
}

/** Supprimer le prix lié au brief ou la photo héros rendrait le visuel faux ou vide : refusé. */
export function supprimable(o: Obj): boolean {
  return o.role !== "price" && o.role !== "hero" && !(o.kind === "image");
}

function cloner(d: Doc, action: string): Doc {
  const c = structuredClone(d);
  c.history.push({ rev: c.history.length + 1, auteur: "client", action });
  return c;
}
function appliquer(d: Doc, id: string, action: string, f: (o: Obj) => void): Doc {
  if (!trouver(d, id) || !modifiable(d, id)) return d;
  const c = cloner(d, action);
  f(trouver(c, id)!);
  return c;
}
const arrondi = (v: number) => Math.round(v * 10) / 10;

export function deplacer(d: Doc, id: string, dx: number, dy: number): Doc {
  return appliquer(d, id, `deplacer:${id}`, (o) => {
    if (o.kind === "line") { o.x1 = arrondi(o.x1 + dx); o.x2 = arrondi(o.x2 + dx); o.y1 = arrondi(o.y1 + dy); o.y2 = arrondi(o.y2 + dy); }
    else { o.box.x = arrondi(o.box.x + dx); o.box.y = arrondi(o.box.y + dy); }
  });
}

/**
 * Redimensionne par un coin, le coin opposé restant fixe. Photos : proportions toujours conservées (jamais
 * déformées). Textes : la taille de police suit la hauteur, la boîte suit la largeur. Formes : libres,
 * proportions conservées si `garder`.
 */
export function redimensionner(d: Doc, id: string, coin: Coin, px: number, py: number, garder = false): Doc {
  return appliquer(d, id, `redimensionner:${id}`, (o) => {
    if (o.kind === "line") return;
    const b = o.box, ancre = { x: coin.includes("w") ? b.x + b.w : b.x, y: coin.includes("n") ? b.y + b.h : b.y };
    let w = Math.max(24, Math.abs(px - ancre.x)), h = Math.max(24, Math.abs(py - ancre.y));
    const rapport = b.w / b.h;
    if (o.kind === "image" || garder || o.kind === "text") {
      if (w / h > rapport) w = h * rapport; else h = w / rapport;
    }
    const x = coin.includes("w") ? ancre.x - w : ancre.x, y = coin.includes("n") ? ancre.y - h : ancre.y;
    if (o.kind === "text") {
      const k = h / b.h;
      o.font.size = Math.max(10, Math.round(o.font.size * k));
    }
    o.box = { x: arrondi(x), y: arrondi(y), w: arrondi(w), h: arrondi(h) };
  });
}

export function deplacerExtremite(d: Doc, id: string, bout: 1 | 2, x: number, y: number): Doc {
  return appliquer(d, id, `extremite:${id}`, (o) => {
    if (o.kind !== "line") return;
    if (bout === 1) { o.x1 = arrondi(x); o.y1 = arrondi(y); } else { o.x2 = arrondi(x); o.y2 = arrondi(y); }
  });
}

export interface Retouche { lignes?: string[]; taille?: number; couleur?: string; opacite?: number; gras?: boolean; italique?: boolean }
export function retoucher(d: Doc, id: string, r: Retouche): Doc {
  return appliquer(d, id, `retoucher:${id}`, (o) => {
    if (r.opacite !== undefined) o.opacity = Math.min(1, Math.max(0.05, r.opacite));
    if (o.kind === "text") {
      if (r.lignes) {
        o.lines = r.lignes.slice(0, 6);
        o.box.h = o.lines.length * o.font.size * o.lineHeight;
      }
      if (r.taille !== undefined) { o.font.size = Math.min(400, Math.max(10, Math.round(r.taille))); o.box.h = o.lines.length * o.font.size * o.lineHeight; }
      if (r.couleur && /^#[0-9a-f]{6}$/i.test(r.couleur)) o.font.fill = r.couleur;
      if (r.gras !== undefined) o.font.weight = r.gras ? 800 : 500;
      if (r.italique !== undefined) o.font.italic = r.italique;
    } else if (o.kind === "shape") {
      if (r.couleur && /^#[0-9a-f]{6}$/i.test(r.couleur) && !o.fill.startsWith("url(")) o.fill = r.couleur;
    } else if (o.kind === "line") {
      if (r.couleur && /^#[0-9a-f]{6}$/i.test(r.couleur)) o.stroke = r.couleur;
    }
  });
}

export function supprimer(d: Doc, id: string): Doc {
  const o = trouver(d, id);
  if (!o || !modifiable(d, id) || !supprimable(o)) return d;
  const c = cloner(d, `supprimer:${id}`);
  for (const l of c.layers) l.objects = l.objects.filter((x) => x.id !== id);
  return c;
}

/** Pile annuler / rétablir : toujours des documents entiers, donc jamais d'état intermédiaire incohérent. */
export interface Historique { passe: Doc[]; present: Doc; futur: Doc[] }
export const debut = (d: Doc): Historique => ({ passe: [], present: d, futur: [] });
export function pousser(h: Historique, d: Doc): Historique {
  if (d === h.present) return h;
  return { passe: [...h.passe, h.present].slice(-100), present: d, futur: [] };
}
export const annuler = (h: Historique): Historique => (h.passe.length ? { passe: h.passe.slice(0, -1), present: h.passe[h.passe.length - 1]!, futur: [h.present, ...h.futur] } : h);
export const retablir = (h: Historique): Historique => (h.futur.length ? { passe: [...h.passe, h.present], present: h.futur[0]!, futur: h.futur.slice(1) } : h);
