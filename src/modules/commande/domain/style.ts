/**
 * Identité graphique d'une création, entièrement déduite de sa graine : deux
 * clients au même texte obtiennent deux designs, et une création rouverte
 * retrouve exactement le sien.
 */

/** [fond sombre, encre claire, accent] */
export const PALETTES = [
  ["#0b2f25", "#f8f2e4", "#f0bc45"], ["#0e1638", "#eef1ff", "#5fd4f5"], ["#2f0f38", "#fdf0fa", "#ff8fb8"],
  ["#14110b", "#f9f5ec", "#dcb65c"], ["#5f1a0e", "#fff4ec", "#ffc857"], ["#08262e", "#ecfbfb", "#ff7a59"],
  ["#101012", "#f4f4f2", "#c8f560"], ["#3d0a1e", "#fff0f3", "#f4b6a0"], ["#13294b", "#f5f1e8", "#ff9f1c"],
  ["#1d3b2a", "#f3f7ea", "#c9e265"], ["#241a52", "#f3f0ff", "#ffd166"], ["#2b1d14", "#faf1e6", "#e8915b"],
  ["#00343f", "#eefaf7", "#7ef0c1"], ["#1c1c28", "#f2f2fa", "#a78bfa"], ["#4a0f0f", "#fdf3e7", "#e5c07b"],
  ["#0a1f14", "#eef6f0", "#4ade80"], ["#1a0b2e", "#f7efff", "#22d3ee"], ["#262321", "#f7f3ee", "#ef6f6c"],
] as const;

/** `chasse` : largeur moyenne d'un caractère de titre, en fraction du corps (prudente). */
export const POLICES = [
  { titre: "Playfair Display", repli: "Georgia,serif", chasse: 0.56, graisse: 700, capitales: false },
  { titre: "Montserrat", repli: "Arial,sans-serif", chasse: 0.66, graisse: 800, capitales: false },
  { titre: "Oswald", repli: "'Arial Narrow',sans-serif", chasse: 0.68, graisse: 700, capitales: true },
  { titre: "Cormorant Garamond", repli: "Georgia,serif", chasse: 0.52, graisse: 700, capitales: false },
  { titre: "Space Grotesk", repli: "Arial,sans-serif", chasse: 0.62, graisse: 700, capitales: false },
  { titre: "DM Serif Display", repli: "Georgia,serif", chasse: 0.57, graisse: 400, capitales: false },
  { titre: "Bebas Neue", repli: "'Arial Narrow',sans-serif", chasse: 0.6, graisse: 400, capitales: true },
] as const;

export interface Style {
  readonly couleurs: (typeof PALETTES)[number];
  readonly police: (typeof POLICES)[number];
  readonly cadre: number;
  readonly decor: number;
  readonly puce: number;
  readonly centre: boolean;
  readonly arrondi: number;
  readonly entete: number;
  /** Alterne photo plein cadre et photo encadrée à partir de ce rang. */
  readonly rythme: number;
  readonly mouvement: number;
  /** 1 : photo en colonne pleine hauteur, texte à côté (au lieu de photo en tête). */
  readonly mise: number;
}

/** Une graine absente (anciennes créations) se déduit du texte. */
export const graineDe = (texte: string): number => [...texte].reduce((t, c) => (Math.imul(t, 31) + c.charCodeAt(0)) >>> 0, 2166136261);

/** Les graines au hasard restent sous cette borne ; au-dessus, la graine désigne un modèle du catalogue. */
export const GRAINE_MAX = 2_000_000_000;
const BASE_MODELE = 2_100_000_000;
export const NB_MODELES = 50;

const NOMS_PALETTES = ["Émeraude & or", "Minuit électrique", "Prune & rose", "Ébène doré", "Braise", "Lagune corail", "Noir citron", "Bordeaux pêche", "Marine ambre", "Forêt lime", "Indigo soleil", "Terre cuite", "Océan menthe", "Ardoise violette", "Grenat royal", "Jungle néon", "Cosmos cyan", "Charbon corail"];
const AMBIANCES = ["classique", "moderne", "affiche", "raffiné", "tech", "éditorial", "impact"];
const DECALAGE_FORMAT = ["flyer", "affiche", "publicite", "pageVente", "magazine", "carrousel", "document", "tableauVente", "brochure"];

/** Graine qui désigne le modèle `n` (0 à 49) du catalogue. */
export const graineModele = (n: number): number => BASE_MODELE + n;
export const modeleDe = (graine: number): number | null => (graine >= BASE_MODELE && graine < BASE_MODELE + NB_MODELES ? graine - BASE_MODELE : null);

/**
 * Catalogue : chaque format a ses 50 modèles, tous différents (le couple palette/police
 * est unique, garanti par le théorème des restes chinois) et distincts d'un format à l'autre.
 */
function styleCatalogue(n: number, format: string): Style {
  const d = Math.max(0, DECALAGE_FORMAT.indexOf(format)) * 7;
  const palette = (n + d) % PALETTES.length;
  const police = (n + d * 3) % POLICES.length;
  return {
    couleurs: PALETTES[palette] ?? PALETTES[0],
    police: POLICES[police] ?? POLICES[0],
    cadre: (n * 2 + d) % 5,
    decor: (n * 5 + Math.floor(n / 6) + d) % 6,
    puce: (n + Math.floor(n / 4)) % 4,
    entete: (n + Math.floor(n / 3)) % 3,
    centre: (n + d) % 3 === 0,
    arrondi: [0, 14, 52][(n + Math.floor(n / 5)) % 3] ?? 52,
    rythme: Math.floor(n / 2) % 2,
    mouvement: n % 3,
    mise: (n + Math.floor(n / 4)) % 3 === 0 ? 1 : 0,
  };
}

export function nomModele(n: number, format: string): string {
  const s = styleCatalogue(n, format);
  return `${NOMS_PALETTES[PALETTES.indexOf(s.couleurs)] ?? "Modèle"} · ${AMBIANCES[POLICES.indexOf(s.police)] ?? ""}`;
}

/**
 * Choix automatique : un modèle absent des créations récentes du même type, tiré au
 * hasard parmi ceux qui restent. Si tous ont servi, le plus ancien est repris.
 */
export function choisirModele(recents: readonly number[], tirage: number): number {
  const vus = new Set(recents.filter((n) => n >= 0 && n < NB_MODELES));
  const libres = Array.from({ length: NB_MODELES }, (_, n) => n).filter((n) => !vus.has(n));
  if (libres.length) return libres[tirage % libres.length] ?? 0;
  return recents[recents.length - 1] ?? 0;
}

export const couleursModele = (n: number, format: string) => styleCatalogue(n, format).couleurs;

export function styleDe(graine: number, format = ""): Style {
  const modele = modeleDe(graine);
  if (modele !== null) return styleCatalogue(modele, format);
  let etat = graine >>> 0;
  // Générateur mulberry32 : suite stable, bien répartie même pour des graines voisines.
  const tirer = (n: number) => {
    etat = (etat + 0x6d2b79f5) >>> 0;
    let t = Math.imul(etat ^ (etat >>> 15), etat | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return (((t ^ (t >>> 14)) >>> 0) / 4294967296) * n | 0;
  };
  return {
    couleurs: PALETTES[tirer(PALETTES.length)] ?? PALETTES[0],
    police: POLICES[tirer(POLICES.length)] ?? POLICES[0],
    cadre: tirer(5), decor: tirer(6), puce: tirer(4), centre: tirer(3) === 0,
    arrondi: [0, 14, 52][tirer(3)] ?? 52, entete: tirer(3), rythme: tirer(2), mouvement: tirer(3), mise: tirer(3) === 0 ? 1 : 0,
  };
}

export function urlPolices(s: Style): string {
  const graisses = s.police.graisse === 400 ? "" : `:wght@${s.police.graisse}`;
  return `https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800&family=${s.police.titre.replace(/ /g, "+")}${graisses}&display=swap`;
}
