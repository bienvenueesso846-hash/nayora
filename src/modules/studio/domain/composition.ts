/** Creative Direction + Composition : trois grammaires réellement différentes. */
import { placer } from "@/modules/commande/domain/cadrage";
import type { Analyse } from "./perception";
import type { Box, Doc, Font, ImageObj, Layer, Obj, TextObj } from "./document";

export interface Brief { marque: string; produit: string; prix: { valeur: number; devise: "F" }; accroche: string; etiquettes: string[]; contact: string; cta: string; photoTexte?: string[] }
export const formatPrix = (p: Brief["prix"]) => p.valeur.toLocaleString("fr-FR").replace(/[  ]/g, " ") + " " + p.devise;

/* Largeur estimée par police (facteur em) — validée ensuite par mesure réelle dans le navigateur. */
const K: Record<string, [number, number]> = { "Archivo Black": [0.62, 0.74], Anton: [0.4, 0.46], Cardo: [0.47, 0.66], "DM Sans": [0.54, 0.66], "Crimson Text": [0.43, 0.6] };
export const largeur = (t: string, f: Font) => t.length * f.size * (K[f.family]?.[f.caps ? 1 : 0] ?? 0.6) + (f.tracking ?? 0) * t.length;

export function ajuster(texte: string, maxW: number, maxL: number, smax: number, smin: number, f: Font): { lines: string[]; size: number } {
  for (let s = smax; s >= smin; s -= 2) {
    const ft = { ...f, size: s }, mots = texte.split(/\s+/), lines: string[] = [""];
    for (const m of mots) { const c = lines.at(-1)! ? lines.at(-1)! + " " + m : m; if (largeur(c, ft) <= maxW) lines[lines.length - 1] = c; else lines.push(m); }
    if (lines.length <= maxL && lines.every((l) => largeur(l, ft) <= maxW)) return { lines, size: s };
  }
  return { lines: [texte], size: smin };
}

const mix = (h: string, to: string, t: number) => { const a = h.match(/\w\w/g)!.map((x) => parseInt(x, 16)), b = to.match(/\w\w/g)!.map((x) => parseInt(x, 16)); return "#" + a.map((v, i) => Math.round(v + (b[i]! - v) * t).toString(16).padStart(2, "0")).join(""); };
const sat = (h: string) => { const [r, g, b] = h.match(/\w\w/g)!.map((x) => parseInt(x, 16)); return (Math.max(r!, g!, b!) - Math.min(r!, g!, b!)) / 255; };

export function palette(a: Analyse) {
  const cand = a.palette.filter((p) => p.lum > 0.04 && p.lum < 0.7);
  const accent = (cand.sort((x, y) => sat(y.hex) * y.part ** 0.3 - sat(x.hex) * x.part ** 0.3)[0] ?? a.palette[0]!).hex;
  const sombre = [...a.palette].sort((x, y) => x.lum - y.lum)[0]!.hex;
  const clair = [...a.palette].sort((x, y) => y.lum - x.lum)[0]!.hex;
  return { accent: mix(accent, "#ffffff", 0.18), accentFonce: accent, nuit: mix(sombre, "#000000", 0.55), nuit2: mix(sombre, "#000000", 0.75), papier: mix(clair, "#ffffff", 0.82), encre: mix(sombre, "#000000", 0.7) };
}

/** Place la photo dans un cadre sans couper le sujet (réutilise le placement du moteur actuel). */
function vue(a: Analyse, cadre: Box, zone?: { x0: number; y0: number; x1: number; y1: number }) {
  const q = placer({ src: "", l: a.dims.l, h: a.dims.h, sujet: a.sujet }, { l: cadre.w, h: cadre.h }, { zone, marge: 0.04, zoomMax: 1.25 });
  return { view: { x: -q.x / q.l, y: -q.y / q.h, w: cadre.w / q.l, h: cadre.h / q.h }, fond: q.fond, echelle: q.echelle, pose: { x: q.x, y: q.y, w: q.l, h: q.h } };
}
export function sujetDansDoc(img: ImageObj, a: Analyse) {
  const m = (u: number, v: number) => ({ x: img.box.x + ((u - img.view.x) / img.view.w) * img.box.w, y: img.box.y + ((v - img.view.y) / img.view.h) * img.box.h });
  const p0 = m(a.sujet.x0, a.sujet.y0), p1 = m(a.sujet.x1, a.sujet.y1);
  return { x: p0.x, y: p0.y, w: p1.x - p0.x, h: p1.y - p0.y };
}

let seq = 0;
const T = (role: TextObj["role"], box: Box, lines: string[], font: Font, extra: Partial<TextObj> = {}): TextObj => ({ id: `t${++seq}`, kind: "text", role, box, lines, font, lineHeight: 1.08, ...extra });
const nb = (lines: string[], f: Font, lh = 1.08) => ({ w: Math.max(...lines.map((l) => largeur(l, f))), h: lines.length * f.size * lh });

export type Direction = "editorial" | "commercial" | "contemporain";

type R = { x: number; y: number; w: number; h: number };
/** Zones protégées (objets et peau estimés) projetées dans le canevas, d'après la vue de chaque photo. */
export function zonesProtegees(img: ImageObj, a: Analyse): R[] {
  const m = (u: number, v: number) => ({ x: img.box.x + ((u - img.view.x) / img.view.w) * img.box.w, y: img.box.y + ((v - img.view.y) / img.view.h) * img.box.h });
  const src = a.carte.protege.length ? a.carte.protege : [a.sujet];
  return src.map((z) => { const p0 = m(z.x0, z.y0), p1 = m(z.x1, z.y1); return { x: p0.x, y: p0.y, w: p1.x - p0.x, h: p1.y - p0.y }; });
}

export function composer(dir: Direction, brief: Brief, a: Analyse, assetId: string, ref: string, graine = 0): Doc {
  seq = 0;
  const P = palette(a), prix = formatPrix(brief.prix), W = 1080, H = 1350;
  const doc: Doc = {
    schema: "nayora.doc/1", id: `doc_${dir}_${assetId}`,
    canvas: { w: W, h: H, unit: "px", bg: P.nuit },
    engine: { composer: "proto-0.1", renderer: "svg-det-1" }, palette: P,
    assets: { [assetId]: { kind: "image", ref, w: a.dims.l, h: a.dims.h, sha: assetId, subject: a.sujet } },
    gradients: [], layers: [],
    meta: { direction: { id: dir, nom: "", justification: [], partPhoto: [0, 1] }, brief: JSON.stringify([brief.marque, brief.prix.valeur]) },
    history: [{ rev: 1, auteur: "moteur", action: `composer:${dir}` }],
  };
    // Quand la photo entière ne remplit pas le cadre sans couper le produit, le cadre se resserre autour d'elle
  // (jamais de fond flou : il fait amateur et n'ajoute aucune information).
  const hero = (cadre: Box, extra: Partial<ImageObj> = {}, zone?: Parameters<typeof vue>[2]): ImageObj => {
    const v = vue(a, cadre, zone);
    if (!v.fond) return { id: "hero", kind: "image", role: "hero", asset: assetId, box: cadre, view: v.view, ...extra };
    doc.meta.ajustee = true;
    const P = { x: cadre.x + v.pose.x, y: cadre.y + v.pose.y, w: v.pose.w, h: v.pose.h };
    const x0 = Math.max(cadre.x, P.x), y0 = Math.max(cadre.y, P.y), x1 = Math.min(cadre.x + cadre.w, P.x + P.w), y1 = Math.min(cadre.y + cadre.h, P.y + P.h);
    const box = { x: Math.round(x0), y: Math.round(y0), w: Math.round(x1 - x0), h: Math.round(y1 - y0) };
    return { id: "hero", kind: "image", role: "hero", asset: assetId, box, view: { x: (x0 - P.x) / P.w, y: (y0 - P.y) / P.h, w: (x1 - x0) / P.w, h: (y1 - y0) / P.h }, ...extra };
  };
  const L = (id: string, name: string, objects: Obj[]): Layer => ({ id, name, visible: true, locked: false, objects });
  const sans = (size: number, fill: string, w = 600, o: Partial<Font> = {}): Font => ({ family: "DM Sans", size, weight: w, fill, ...o });

  const omises: string[] = [];
  const brand = (x: number, y: number, fill: string) => T("brand", { x, y, w: 700, h: 36 }, [brief.marque], sans(32, fill, 700, { caps: true, tracking: 6 }));

  if (dir === "editorial") {
    doc.meta.direction = { id: dir, nom: "Editorial Luxury", partPhoto: [0.5, 0.62], justification: [
      "La photo est présentée entière, dans un cadre fin : le produit est seul dans l'image, aucun texte ne passe dessus.",
      `Le sujet n'est pas séparé du fond (méthode : estimation géométrique, fiabilité ${a.score.fiabilite}) : la photo reste intacte${a.score.fiabilite === "faible" ? ", fond flouté pour combler le format" : ""}.`,
      "Le texte occupe un espace dédié sous la photo : accroche en serif, prix en italique, une ligne de contact.", "Typographie à empattements et filet de laiton : sobriété de magazine."] };
    doc.canvas.bg = P.nuit2;
    const hb: Box = { x: 48, y: 96, w: 984, h: 820 };
    const h = hero(hb);
    const ft: Font = { family: "Cardo", size: 84, weight: 700, fill: P.papier };
    const t = ajuster(brief.accroche, 960, 2, 84, 52, ft);
    const lh = t.size * 1.06;
    const tt = T("title", { x: 60, y: 950, w: 960, h: t.lines.length * lh }, t.lines, { ...ft, size: t.size });
    tt.lineHeight = 1.06;
    const yPrix = 950 + t.lines.length * lh + 18;
    const pr = T("price", { x: 60, y: yPrix, w: 700, h: 90 }, [`dès ${prix}`], { family: "Cardo", size: 76, weight: 400, fill: P.accent, italic: true }, { bind: "brief.prix" });
    doc.layers = [
      L("L0", "Cadre", [{ id: "cadre", kind: "shape", role: "decor", shape: "rect", box: { x: 32, y: 80, w: 1016, h: 852 }, fill: "none", stroke: P.accent, strokeW: 2 }]),
      L("L1", "Photo", [h]),
      L("L3", "Texte", [
        brand(60, 38, P.papier), tt, pr,
        { id: "filet", kind: "line", role: "decor", x1: 60, y1: 1240, x2: 240, y2: 1240, stroke: P.accent, w: 3 },
        T("cta", { x: 60, y: 1256, w: 960, h: 40 }, [`${brief.cta}  ·  ${brief.contact}`], sans(32, P.papier, 500)),
      ]),
    ];
  } else if (dir === "commercial") {
    doc.meta.direction = { id: dir, nom: "Commercial Impact", partPhoto: [0.6, 0.72], justification: [
      "La photo reste en haut, large, pour que le produit soit reconnu avant tout texte.", "Le prix est un sceau posé dans le bandeau, hors de la photo : lisible en une seconde sans masquer le produit.",
      "Le bandeau bas regroupe titre, atouts et action ; rien ne chevauche le sujet.", "Couleur d'accent tirée de la photo, bandeau sombre pour un contraste maximal."] };
    doc.canvas.bg = P.nuit2;
    const hb = { x: 0, y: 0, w: W, h: 860 };
    const h = hero(hb);
    const fb: Font = { family: "Archivo Black", size: 56, weight: 900, fill: P.papier, caps: true };
    const t = ajuster(brief.accroche, 660, 2, 56, 36, fb);
    const tt = T("title", { x: 56, y: 896, w: 660, h: t.lines.length * t.size * 1.06 }, t.lines, { ...fb, size: t.size }); tt.lineHeight = 1.06;
    const chips: Obj[] = []; let cx = 56, rang = 0;
    const yChips = 896 + t.lines.length * t.size * 1.06 + 22;
    for (const [i, e] of brief.etiquettes.slice(0, 3).entries()) {
      const f = sans(32, P.papier, 600); const w = largeur(e, f) + 44;
      if (cx + w > 716) { rang++; cx = 56; }
      if (rang > 1 || cx + w > 716) { omises.push(e); continue; }
      const y = yChips + rang * 64;
      chips.push({ id: `chipb${i}`, kind: "shape", role: "decor", shape: "rect", box: { x: cx, y, w, h: 54 }, fill: "none", stroke: P.accent, strokeW: 2, radius: 27 });
      chips.push(T("label", { x: cx + 22, y: y + 9, w: w - 44, h: 36 }, [e], f)); cx += w + 14;
    }
    // La marque va en haut à gauche si cette zone de la photo est libre de produit et de visage estimés ;
    // sinon elle descend dans le bandeau : une marque ne recouvre jamais le produit.
    const bf = sans(32, P.papier, 700, { caps: true, tracking: 6 }), bw = largeur(brief.marque.toUpperCase(), bf);
    const zp = zonesProtegees(h, a), cand = { x: 56, y: 48, w: bw, h: 40 };
    const libre = !zp.some((z) => Math.max(0, Math.min(cand.x + cand.w, z.x + z.w) - Math.max(cand.x, z.x)) * Math.max(0, Math.min(cand.y + cand.h, z.y + z.h) - Math.max(cand.y, z.y)) > 0);
    const brandLibre = libre ? brand(56, 48, P.papier) : brand(56, 1276, P.papier);
    doc.layers = [
      L("L1", "Photo", [h]),
      L("L2", "Bandeau", [{ id: "bandeau", kind: "shape", role: "panel", shape: "rect", box: { x: 0, y: 860, w: W, h: 490 }, fill: P.nuit }]),
      L("L3", "Prix", [
        { id: "sceau", kind: "shape", role: "decor", shape: "star", box: { x: 760, y: 884, w: 270, h: 270 }, fill: P.accent, shadow: true, rot: 8 },
        T("label", { x: 760, y: 958, w: 270, h: 40 }, ["dès"], { family: "DM Sans", size: 32, weight: 700, fill: P.nuit, anchor: "middle" }, { rot: 8, container: "sceau" }),
        T("price", { x: 760, y: 996, w: 270, h: 80 }, [prix], { family: "Archivo Black", size: 48, weight: 900, fill: P.nuit, anchor: "middle" }, { bind: "brief.prix", rot: 8, container: "sceau" }),
      ]),
      L("L4", "Texte", [brandLibre, tt, ...chips,
        { id: "cta-fond", kind: "shape", role: "panel", shape: "rect", box: { x: 56, y: 1174, w: 968, h: 90 }, fill: P.accent, radius: 45 },
        T("cta", { x: 56, y: 1196, w: 968, h: 50 }, [`${brief.cta} · ${brief.contact}`], { family: "DM Sans", size: 36, weight: 800, fill: P.nuit, anchor: "middle" })]),
    ];
  } else {
    doc.meta.direction = { id: dir, nom: "Contemporary Art Direction", partPhoto: [0.38, 0.55], justification: [
      "La photo devient un objet posé et incliné (carte à ombre portée) sur un fond clair : composition asymétrique.",
      "Les atouts sont reliés au produit par des traits fins : le client voit l'objet et son explication en même temps. Les points d'ancrage sont des positions estimées sur la photo, pas des détails détectés.",
      "Le prix en chiffres condensés géants occupe le bas gauche, l'action en bas.", "Aucun décor typographique : seul le produit, son prix et ses atouts."] };
    doc.canvas.bg = P.papier;
    const rot = graine % 2 ? 3 : -3;
    const box: Box = { x: 120, y: 280, w: 840, h: 640 };
    const h = hero(box, { rot, shadow: true, radius: 18 });
    const centre = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
    const rotP = (x: number, y: number) => { const r = (rot * Math.PI) / 180, dx = x - centre.x, dy = y - centre.y; return { x: centre.x + dx * Math.cos(r) - dy * Math.sin(r), y: centre.y + dx * Math.sin(r) + dy * Math.cos(r) }; };
    const sj = sujetDansDoc(h, a);
    // Ancrages : trois points sur la photo, tous à droite du prix, pour que les traits montent vers la gauche
    // sans jamais traverser un texte (les étiquettes sont à droite, le prix à gauche). Positions estimées.
    const anc = [0, 1, 2].map((i) => { const p = rotP(box.x + box.w * (0.62 - 0.07 * i), box.y + box.h * (0.86 - 0.12 * i)); return { x: Math.min(p.x, 600), y: p.y }; });
    void sj;
    const ft: Font = { family: "DM Sans", size: 54, weight: 800, fill: P.encre, caps: true };
    const t = ajuster(brief.accroche, 960, 2, 54, 40, ft);
    const fp: Font = { family: "Anton", size: 190, weight: 400, fill: P.accentFonce };
    const pf = ajuster(prix, 480, 1, 190, 90, fp);
    const lab: Obj[] = [];
    let yEt = 1010;
    for (const [i, e] of brief.etiquettes.slice(0, 3).entries()) {
      // Étiquette longue : deux lignes plutôt qu'un corps réduit (32 px minimum, lisible sur téléphone).
      const f = sans(32, P.encre, 600); const x0 = 640, y = yEt, lg = ajuster(e, 380, 2, 32, 32, f).lines, hh = lg.length * 32 * 1.08;
      lab.push(T("label", { x: x0, y, w: 400, h: hh }, lg, f));
      lab.push({ id: `lead${i}`, kind: "line", role: "leader", x1: x0 - 12, y1: y + 20, x2: anc[i]!.x, y2: anc[i]!.y, stroke: P.accentFonce, w: 2, dot: true });
      yEt += hh + 26;
    }
    doc.layers = [
      L("L1", "Photo", [{ id: "decale", kind: "shape", role: "decor", shape: "rect", box: { x: box.x + 28, y: box.y + 28, w: box.w, h: box.h }, fill: P.accentFonce, rot, radius: 18 }, h]),
      L("L2", "Texte", [
        brand(60, 40, P.encre),
        T("title", { x: 60, y: 90, w: 960, h: t.lines.length * t.size * 1.06 }, t.lines, { ...ft, size: t.size }),
        T("label", { x: 60, y: 972, w: 300, h: 40 }, ["dès"], { family: "DM Sans", size: 34, weight: 700, fill: P.encre }),
        T("price", { x: 60, y: 1022, w: 480, h: pf.size * 1.1 }, pf.lines, { ...fp, size: pf.size }, { bind: "brief.prix" }),
        T("cta", { x: 60, y: 1268, w: 960, h: 40 }, [`${brief.cta} · ${brief.contact}`], sans(32, P.encre, 700)),
        ...lab,
      ]),
    ];
  }
  if (omises.length) doc.meta.omises = omises;
  return doc;
}
