/**
 * Pont entre le parcours de création existant et le moteur Studio.
 * Une affiche d'une seule image est dessinée par le moteur (cadrage sans bande floue, contrôle qualité,
 * prix et contact vérifiés) quand la photo porte sa grille d'analyse. Sinon, `null` : l'appelant garde
 * l'ancien rendu. Aucun paiement, crédit ou compte n'est concerné : fonction pure.
 */
import { lirePhoto, sansMarque } from "@/modules/commande/domain/cadrage";
import type { Contenu } from "@/modules/commande/domain/contenu";
import type { Grille } from "@/modules/studio/domain/perception";
import type { Brief } from "@/modules/studio/domain/composition";
import { empreinteGrille, produire } from "./produire";

const LARGEUR_GRILLE = 96;
/** Polices du moteur (identiques à celles de l'export d'/atelier). */
export const URL_POLICES_STUDIO =
  "https://fonts.googleapis.com/css2?family=Anton&family=Archivo+Black&family=Cardo:ital,wght@0,400;0,700;1,400&family=DM+Sans:wght@400;500;600;700;800;900&display=swap";

/** RGB de la miniature → texte base64url (2 octets d'en-tête : largeur, hauteur). Transporté dans l'URL de la photo. */
export function encoderGrille(rgba: ArrayLike<number>, w: number, h: number): string {
  const o = new Uint8Array(2 + w * h * 3);
  o[0] = w; o[1] = h;
  for (let i = 0; i < w * h; i++) { o[2 + i * 3] = rgba[i * 4] ?? 0; o[3 + i * 3] = rgba[i * 4 + 1] ?? 0; o[4 + i * 3] = rgba[i * 4 + 2] ?? 0; }
  let bin = "";
  for (let i = 0; i < o.length; i += 0x8000) bin += String.fromCharCode(...o.subarray(i, i + 0x8000));
  return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}
export const LARGEUR_MINIATURE = LARGEUR_GRILLE;

export function lireGrille(url: string): Grille | null {
  const m = /;grille=([A-Za-z0-9_-]+);base64,/.exec(url.slice(0, 40_000));
  const p = lirePhoto(url);
  if (!m || !m[1] || !p) return null;
  try {
    const b = atob(m[1].replace(/-/g, "+").replace(/_/g, "/"));
    const w = b.charCodeAt(0), h = b.charCodeAt(1);
    if (!w || !h || b.length !== 2 + w * h * 3) return null;
    const rgba: number[] = [];
    for (let i = 0; i < w * h; i++) rgba.push(b.charCodeAt(2 + i * 3), b.charCodeAt(3 + i * 3), b.charCodeAt(4 + i * 3), 255);
    return { w, h, iw: p.l, ih: p.h, rgba, sha: empreinteGrille(rgba) };
  } catch {
    return null;
  }
}

/** « 22890000000 » → « +228 90 00 00 00 ». Un numéro non reconnu est rendu tel quel, jamais modifié. */
export function formaterContact(brut: string): string {
  const n = brut.replace(/\D/g, "");
  if (/^2[0-9]{2}[0-9]{8}$/.test(n)) return `+${n.slice(0, 3)} ${n.slice(3).replace(/(\d{2})(?=\d)/g, "$1 ").trim()}`;
  return n ? brut.trim() : "";
}

const PRIX = /(\d{1,3}(?:[  .]\d{3})+|\d{3,7})\s?(?:F\s?CFA|FCFA|CFA|F)\b/i;
/** Premier prix écrit dans les textes du client ; `null` s'il n'y en a pas. Jamais inventé. */
export function trouverPrix(textes: string[]): number | null {
  for (const t of textes) {
    const m = PRIX.exec(t);
    if (m?.[1]) { const v = Number(m[1].replace(/[\s .]/g, "")); if (Number.isFinite(v) && v > 0) return v; }
  }
  return null;
}
const sansPrix = (t: string) => !PRIX.test(t);

export interface EntreeAffiche { contenu: Contenu; marque: string; whatsapp: string; photo: string; graine: number }

export function afficheStudio(e: EntreeAffiche): { svg: string; direction: string } | null {
  const grille = lireGrille(e.photo);
  if (!grille) return null;
  const c = e.contenu;
  const tous = [c.titre, c.accroche, ...c.blocs.flatMap((b) => [b.titre, b.texte, ...b.points])];
  const prix = trouverPrix(tous);
  if (prix === null) return null;
  const etiquettes = [...new Set(c.blocs.flatMap((b) => b.points).map((p) => p.trim()).filter((p) => p && sansPrix(p) && p.length <= 40))].slice(0, 4);
  const brief: Brief = {
    marque: e.marque, produit: c.blocs[0]?.titre || c.titre, prix: { valeur: prix, devise: "F" },
    accroche: c.titre, etiquettes, contact: formaterContact(e.whatsapp), cta: c.appel || "Voir la collection",
  };
  const prod = produire(grille, sansMarque(e.photo), brief, e.graine);
  const livrables = prod.propositions.filter((p) => p.livrable);
  const choix = livrables.length ? (livrables[e.graine % livrables.length] ?? livrables[0]!) : null;
  return choix ? { svg: choix.svg, direction: choix.direction } : null;
}
