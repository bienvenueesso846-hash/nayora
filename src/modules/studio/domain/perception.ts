/** Photo Intelligence : mesures techniques, couleurs, sujet, zones libres. */
import { trouverSujet, type Sujet } from "./sujet";
import { cartePerception, type CarteSortie } from "./carte";

export interface Grille { w: number; h: number; iw: number; ih: number; rgba: number[]; sha: string }
export interface Zone { nom: "gauche" | "droite" | "haut" | "bas"; x0: number; y0: number; x1: number; y1: number; aire: number; agitation: number }
export interface Analyse {
  dims: { l: number; h: number; ratio: number };
  technique: { nettete: number; exposition: number; contraste: number; ecrete: number };
  palette: { hex: string; part: number; lum: number }[];
  sujet: Sujet;
  /** Objets, peau et zones à protéger : estimation géométrique, jamais une segmentation. */
  carte: CarteSortie;
  zones: Zone[];
  score: { technique: number; lisibilite: number; composition: number; global: number; fiabilite: "elevee" | "moyenne" | "faible" };
  verdict: string[];
}

const lum = (r: number, g: number, b: number) => 0.2126 * lin(r) + 0.7152 * lin(g) + 0.0722 * lin(b);
const lin = (c: number) => { const s = c / 255; return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4; };
const hex = (r: number, g: number, b: number) => "#" + [r, g, b].map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");

/** Variance du laplacien : mesure de netteté, comparable seulement à taille d'analyse égale. */
function nettete(g: Grille): number {
  const y = (x: number, yy: number) => { const i = (yy * g.w + x) * 4; return 0.299 * g.rgba[i]! + 0.587 * g.rgba[i + 1]! + 0.114 * g.rgba[i + 2]!; };
  let s = 0, s2 = 0, n = 0;
  for (let j = 1; j < g.h - 1; j++) for (let i = 1; i < g.w - 1; i++) { const l = 4 * y(i, j) - y(i - 1, j) - y(i + 1, j) - y(i, j - 1) - y(i, j + 1); s += l; s2 += l * l; n++; }
  return s2 / n - (s / n) ** 2;
}

/** Palette par découpe médiane (déterministe) : 5 couleurs avec leur part. */
function palette(g: Grille, k = 5) {
  type P = [number, number, number];
  const px: P[] = []; for (let i = 0; i < g.w * g.h; i++) px.push([g.rgba[i * 4]!, g.rgba[i * 4 + 1]!, g.rgba[i * 4 + 2]!]);
  let boites: P[][] = [px];
  while (boites.length < k) {
    boites.sort((a, b) => b.length - a.length);
    const b = boites.shift()!; if (b.length < 2) { boites.push(b); break; }
    const ext = [0, 1, 2].map((c) => Math.max(...b.map((p) => p[c]!)) - Math.min(...b.map((p) => p[c]!)));
    const c = ext.indexOf(Math.max(...ext)); b.sort((p, q) => p[c]! - q[c]!);
    boites.push(b.slice(0, b.length >> 1), b.slice(b.length >> 1));
  }
  return boites.map((b) => { const m = [0, 1, 2].map((c) => b.reduce((s, p) => s + p[c]!, 0) / b.length) as P; return { hex: hex(...m), part: b.length / px.length, lum: lum(...m) }; }).sort((a, b) => b.part - a.part);
}

export function analyser(g: Grille): Analyse {
  const lums: number[] = []; for (let i = 0; i < g.w * g.h; i++) lums.push(0.299 * g.rgba[i * 4]! + 0.587 * g.rgba[i * 4 + 1]! + 0.114 * g.rgba[i * 4 + 2]!);
  const moy = lums.reduce((a, b) => a + b, 0) / lums.length;
  const sd = Math.sqrt(lums.reduce((a, b) => a + (b - moy) ** 2, 0) / lums.length);
  const ecrete = lums.filter((v) => v < 8 || v > 247).length / lums.length;
  const net = nettete(g);
  const sujet = trouverSujet(g.rgba, g.w, g.h);
  const carte = cartePerception(g.rgba, g.w, g.h);

  // Agitation locale : gradient moyen d'une zone (0 = uni, 1 = très chargé).
  const grad = (x: number, y: number) => { const i = (y * g.w + x) * 4, j = i + 4, k = i + g.w * 4; return Math.min(1, (Math.abs(lums[y * g.w + x]! - lums[y * g.w + Math.min(g.w - 1, x + 1)]!) + Math.abs(lums[y * g.w + x]! - lums[Math.min(g.h - 1, y + 1) * g.w + x]!)) / 60); void j; void k; };
  const agit = (x0: number, y0: number, x1: number, y1: number) => { let s = 0, n = 0; for (let y = Math.floor(y0 * g.h); y < Math.ceil(y1 * g.h); y++) for (let x = Math.floor(x0 * g.w); x < Math.ceil(x1 * g.w); x++) { s += grad(x, y); n++; } return n ? s / n : 0; };
  const cand: Omit<Zone, "agitation" | "aire">[] = [
    { nom: "gauche", x0: 0, y0: 0, x1: sujet.x0, y1: 1 }, { nom: "droite", x0: sujet.x1, y0: 0, x1: 1, y1: 1 },
    { nom: "haut", x0: 0, y0: 0, x1: 1, y1: sujet.y0 }, { nom: "bas", x0: 0, y0: sujet.y1, x1: 1, y1: 1 },
  ];
  const zones = cand.map((z) => ({ ...z, aire: Math.max(0, (z.x1 - z.x0) * (z.y1 - z.y0)), agitation: agit(z.x0, z.y0, z.x1, z.y1) })).filter((z) => z.aire > 0.02).sort((a, b) => b.aire - a.aire);

  const verdict: string[] = [];
  const minPx = Math.min(g.iw, g.ih), maxPx = Math.max(g.iw, g.ih);
  const tNet = Math.max(0, Math.min(1, net / 900)), tExp = 1 - Math.min(1, Math.abs(moy - 125) / 125), tCon = Math.min(1, sd / 55);
  const tRes = Math.min(1, maxPx / 1500);
  const technique = 0.4 * tNet + 0.25 * tExp + 0.15 * tCon + 0.2 * tRes;
  if (tNet < 0.25) verdict.push(`Photo floue (netteté ${net.toFixed(0)} sur 900 de référence) : ne pas agrandir ; cadrage serré déconseillé.`);
  if (moy < 70) verdict.push(`Photo sombre (luminosité moyenne ${moy.toFixed(0)}/255) : éclaircissement possible, sans changer les teintes.`);
  if (maxPx < 1100) verdict.push(`Résolution limitée (${g.iw}×${g.ih}) : plein cadre 1080 px agrandirait x${(1080 / maxPx).toFixed(1)}.`);
  if (ecrete > 0.2) verdict.push(`${(ecrete * 100).toFixed(0)} % de pixels écrêtés.`);
  const sujetAire = (sujet.x1 - sujet.x0) * (sujet.y1 - sujet.y0);
  const lisibilite = Math.min(1, sujetAire / 0.35) * 0.6 + 0.4 * tCon;
  const composition = Math.min(1, (zones[0]?.aire ?? 0) / 0.2) * 0.5 + 0.5 * (1 - Math.min(1, Math.abs((sujet.x0 + sujet.x1) / 2 - 0.5) * 1.4));
  const global = 0.5 * technique + 0.25 * lisibilite + 0.25 * composition;
  const fiabilite = sujetAire > 0.9 ? "faible" : sujetAire > 0.7 || sujetAire < 0.08 ? "moyenne" : "elevee";
  return {
    dims: { l: g.iw, h: g.ih, ratio: +(g.iw / g.ih).toFixed(3) },
    technique: { nettete: +net.toFixed(1), exposition: +moy.toFixed(1), contraste: +sd.toFixed(1), ecrete: +ecrete.toFixed(3) },
    palette: palette(g), sujet, carte, zones,
    score: { technique: +technique.toFixed(2), lisibilite: +lisibilite.toFixed(2), composition: +composition.toFixed(2), global: +global.toFixed(2), fiabilite },
    verdict,
  };
}
export { lum as luminanceRelative };
