/**
 * Carte de perception géométrique : objets probables, zones de peau probables, zones à protéger.
 *
 * ATTENTION : ce n'est PAS une segmentation. Le résultat est une estimation par couleur de fond et
 * par teinte de peau sur une miniature (≈ 128 px). Elle ne détoure rien, peut rater un produit de la
 * couleur du fond et peut prendre un objet orange ou rosé pour de la peau. Chaque sortie le dit.
 */
import type { Sujet } from "./sujet";

export interface CarteSortie {
  /** Composantes connexes de l'avant-plan estimé, de la plus grande à la plus petite. */
  objets: Sujet[];
  /** Zones dont la couleur ressemble à de la peau (visage, mains) : à ne jamais recouvrir de texte. */
  peau: Sujet[];
  /** Union à protéger : objets + peau. */
  protege: Sujet[];
  /** Faux si les objets estimés couvrent moins de 15 % de l'image : l'estimation est alors indicative seulement. */
  fiable: boolean;
  methode: "estimation géométrique (couleur du fond, teinte de peau) — pas de segmentation";
}

const METHODE = "estimation géométrique (couleur du fond, teinte de peau) — pas de segmentation" as const;

function estPeau(r: number, g: number, b: number): boolean {
  // Seuils YCbCr classiques (Chai & Ngan) : large volontairement, on préfère protéger trop que trop peu.
  const y = 0.299 * r + 0.587 * g + 0.114 * b;
  const cb = 128 - 0.168736 * r - 0.331264 * g + 0.5 * b;
  const cr = 128 + 0.5 * r - 0.418688 * g - 0.081312 * b;
  return y > 35 && cb >= 77 && cb <= 127 && cr >= 133 && cr <= 173 && r > g && r > b;
}

function composantes(masque: Uint8Array, w: number, h: number, minAire: number): Sujet[] {
  const vu = new Uint8Array(w * h);
  const sortie: { s: Sujet; n: number }[] = [];
  const pile: number[] = [];
  for (let d = 0; d < w * h; d++) {
    if (!masque[d] || vu[d]) continue;
    let x0 = w, y0 = h, x1 = 0, y1 = 0, n = 0;
    pile.push(d);
    vu[d] = 1;
    while (pile.length) {
      const i = pile.pop() as number;
      const x = i % w, y = (i / w) | 0;
      n++;
      if (x < x0) x0 = x;
      if (x > x1) x1 = x;
      if (y < y0) y0 = y;
      if (y > y1) y1 = y;
      for (const j of [x > 0 ? i - 1 : -1, x < w - 1 ? i + 1 : -1, y > 0 ? i - w : -1, y < h - 1 ? i + w : -1]) {
        if (j >= 0 && masque[j] && !vu[j]) {
          vu[j] = 1;
          pile.push(j);
        }
      }
    }
    if (n / (w * h) >= minAire) sortie.push({ n, s: { x0: x0 / w, y0: y0 / h, x1: (x1 + 1) / w, y1: (y1 + 1) / h } });
  }
  return sortie.sort((a, b) => b.n - a.n).map((o) => o.s);
}

function fermer(m: Uint8Array, w: number, h: number): Uint8Array {
  // Dilatation puis érosion 3×3 : comble les trous de texture dans un produit.
  const dil = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let v = 0;
      for (let dy = -1; dy <= 1 && !v; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx >= 0 && yy >= 0 && xx < w && yy < h && m[yy * w + xx]) { v = 1; break; }
        }
      dil[y * w + x] = v;
    }
  const ero = new Uint8Array(w * h);
  for (let y = 0; y < h; y++)
    for (let x = 0; x < w; x++) {
      let v = 1;
      for (let dy = -1; dy <= 1 && v; dy++)
        for (let dx = -1; dx <= 1; dx++) {
          const xx = x + dx, yy = y + dy;
          if (xx < 0 || yy < 0 || xx >= w || yy >= h || !dil[yy * w + xx]) { v = 0; break; }
        }
      ero[y * w + x] = v;
    }
  return ero;
}

export function cartePerception(rgba: ArrayLike<number>, w: number, h: number): CarteSortie {
  const px = (i: number) => [rgba[i * 4] ?? 0, rgba[i * 4 + 1] ?? 0, rgba[i * 4 + 2] ?? 0] as const;
  // Modèle de fond : moyenne et écart des pixels du pourtour (4 % de l'image).
  const m = Math.max(2, Math.round(Math.min(w, h) * 0.04));
  const bord: number[] = [];
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) if (x < m || y < m || x >= w - m || y >= h - m) bord.push(y * w + x);
  // Fond hétérogène (mur de bois, tissu…) : une moyenne unique ne marche pas. On garde les teintes
  // dominantes du pourtour (cases de 32 niveaux ≥ 2 % du pourtour, 10 au plus) comme « palette de fond ».
  const cases = new Map<number, { n: number; r: number; g: number; b: number }>();
  for (const i of bord) {
    const [r, g, b] = px(i);
    const k = ((r >> 5) << 6) | ((g >> 5) << 3) | (b >> 5);
    const c = cases.get(k) ?? { n: 0, r: 0, g: 0, b: 0 };
    c.n++; c.r += r; c.g += g; c.b += b;
    cases.set(k, c);
  }
  const fond = [...cases.values()]
    .filter((c) => c.n >= bord.length * 0.02)
    .sort((x, y) => y.n - x.n)
    .slice(0, 10)
    .map((c) => [c.r / c.n, c.g / c.n, c.b / c.n] as const);
  const seuil = 48;

  const avant = new Uint8Array(w * h), peau = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const [r, g, b] = px(i);
    let dmin = 1e9;
    for (const f of fond) dmin = Math.min(dmin, Math.hypot(r - f[0], g - f[1], b - f[2]));
    if (fond.length && dmin > seuil) avant[i] = 1;
    if (estPeau(r, g, b)) peau[i] = 1;
  }
  const objets = composantes(fermer(avant, w, h), w, h, 0.012).slice(0, 8);
  // Une « peau » qui couvre la moitié de l'image ou touche 3 bords est un décor (bois, mur, tissu), pas un visage.
  const zonesPeau = composantes(fermer(peau, w, h), w, h, 0.01)
    .filter((z) => {
      const bords = (z.x0 < 0.02 ? 1 : 0) + (z.y0 < 0.02 ? 1 : 0) + (z.x1 > 0.98 ? 1 : 0) + (z.y1 > 0.98 ? 1 : 0);
      return (z.x1 - z.x0) * (z.y1 - z.y0) < 0.45 && bords < 3;
    })
    .slice(0, 4);
  const aire = objets.reduce((t, o) => t + (o.x1 - o.x0) * (o.y1 - o.y0), 0);
  return { objets, peau: zonesPeau, protege: [...objets, ...zonesPeau], fiable: objets.length > 0 && aire >= 0.15, methode: METHODE };
}
