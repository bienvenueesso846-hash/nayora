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
  return { view: { x: -q.x / q.l, y: -q.y / q.h, w: cadre.w / q.l, h: cadre.h / q.h }, fond: q.fond, echelle: q.echelle };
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
  const hero = (box: Box, extra: Partial<ImageObj> = {}, zone?: Parameters<typeof vue>[2]): ImageObj => { const v = vue(a, box, zone); return { id: "hero", kind: "image", role: "hero", asset: assetId, box, view: v.view, backdrop: v.fond ? "blur" : undefined, ...extra }; };
  const L = (id: string, name: string, objects: Obj[]): Layer => ({ id, name, visible: true, locked: false, objects });
  const sans = (size: number, fill: string, w = 600, o: Partial<Font> = {}): Font => ({ family: "DM Sans", size, weight: w, fill, ...o });

  if (dir === "editorial") {
    doc.meta.direction = { id: dir, nom: "Editorial Luxury", partPhoto: [0.9, 1], justification: [
      "La photo occupe tout le cadre : le produit est le seul décor.", `Le sujet n'est pas séparable du fond (fiabilité ${a.score.fiabilite}) : photo entière conservée${a.score.fiabilite === "faible" ? ", fond flouté pour combler le format portrait" : ""}.`,
      "Texte réduit à une accroche, un prix et une ligne de contact, posés sur un voile dégradé bas.", "Typographie à empattements, aucun encadré : sobriété éditoriale."] };
    doc.canvas.bg = P.nuit2;
    doc.gradients.push({ id: "voile", from: P.nuit2, to: P.nuit2, fromOpacity: 0, toOpacity: 0.94 });
    const h = hero({ x: 0, y: 0, w: W, h: H }, {}, { x0: 0, y0: 0.05, x1: 1, y1: 0.75 });
    const ft: Font = { family: "Cardo", size: 96, weight: 700, fill: P.papier };
    const t = ajuster(brief.accroche, 920, 2, 96, 56, ft);
    const lh = t.size * 1.06, bottom = 1000;
    const tt = T("title", { x: 64, y: bottom - t.lines.length * lh, w: 920, h: t.lines.length * lh }, t.lines, { ...ft, size: t.size });
    tt.lineHeight = 1.06;
    const pr = T("price", { x: 64, y: 1060, w: 700, h: 90 }, [`dès ${prix}`], { family: "Cardo", size: 84, weight: 400, fill: P.accent, italic: true }, { bind: "brief.prix" });
    doc.layers = [
      L("L1", "Photo", [h]),
      L("L2", "Voile", [{ id: "voile", kind: "shape", role: "scrim", shape: "rect", box: { x: 0, y: 560, w: W, h: 790 }, fill: "url(#voile)" }]),
      L("L3", "Texte", [
        T("brand", { x: 64, y: 64, w: 700, h: 36 }, [brief.marque], sans(28, P.papier, 600, { caps: true, tracking: 7 })),
        tt, pr,
        { id: "filet", kind: "line", role: "decor", x1: 64, y1: 1190, x2: 244, y2: 1190, stroke: P.accent, w: 3 },
        T("cta", { x: 64, y: 1216, w: 950, h: 40 }, [`${brief.cta}  ·  ${brief.contact}`], sans(32, P.papier, 500)),
      ]),
    ];
  } else if (dir === "commercial") {
    doc.meta.direction = { id: dir, nom: "Commercial Impact", partPhoto: [0.6, 0.72], justification: [
      "La photo reste en haut, large, pour que le produit soit reconnu avant tout texte.", "Le prix est un sceau placé à cheval sur la photo et le bandeau : lisible en une seconde.",
      "Le bandeau bas regroupe titre, atouts et action ; rien ne chevauche le sujet.", "Couleur d'accent tirée de la photo, bandeau sombre pour un contraste maximal."] };
    doc.canvas.bg = P.nuit2;
    const hb = { x: 0, y: 0, w: W, h: 860 };
    const h = hero(hb);
    const fb: Font = { family: "Archivo Black", size: 64, weight: 900, fill: P.papier, caps: true };
    const t = ajuster(brief.accroche, 640, 2, 64, 36, fb);
    const tt = T("title", { x: 56, y: 904, w: 640, h: t.lines.length * t.size * 1.06 }, t.lines, { ...fb, size: t.size }); tt.lineHeight = 1.06;
    const chips: Obj[] = []; let cx = 56;
    for (const [i, e] of brief.etiquettes.slice(0, 3).entries()) {
      const f = sans(28, P.papier, 600); const w = largeur(e, f) + 44; if (cx + w > 1024) break;
      chips.push({ id: `chipb${i}`, kind: "shape", role: "decor", shape: "rect", box: { x: cx, y: 1070, w, h: 58 }, fill: "none", stroke: P.accent, strokeW: 2, radius: 29 });
      chips.push(T("label", { x: cx + 22, y: 1082, w: w - 44, h: 34 }, [e], f)); cx += w + 14;
    }
    doc.layers = [
      L("L1", "Photo", [h]),
      L("L2", "Bandeau", [{ id: "bandeau", kind: "shape", role: "panel", shape: "rect", box: { x: 0, y: 860, w: W, h: 490 }, fill: P.nuit }]),
      L("L3", "Prix", [
        { id: "sceau", kind: "shape", role: "decor", shape: "star", box: { x: 742, y: 690, w: 300, h: 300 }, fill: P.accent, shadow: true, rot: 8 },
        T("label", { x: 742, y: 770, w: 300, h: 40 }, ["dès"], { family: "DM Sans", size: 34, weight: 700, fill: P.nuit, anchor: "middle" }, { rot: 8, container: "sceau" }),
        T("price", { x: 742, y: 806, w: 300, h: 90 }, [prix], { family: "Archivo Black", size: 62, weight: 900, fill: P.nuit, anchor: "middle" }, { bind: "brief.prix", rot: 8, container: "sceau" }),
      ]),
      L("L4", "Texte", [T("brand", { x: 56, y: 56, w: 600, h: 34 }, [brief.marque], { ...sans(26, P.papier, 700, { caps: true, tracking: 6 }) }), tt, ...chips,
        { id: "cta-fond", kind: "shape", role: "panel", shape: "rect", box: { x: 56, y: 1170, w: 968, h: 108 }, fill: P.accent, radius: 54 },
        T("cta", { x: 56, y: 1196, w: 968, h: 50 }, [`${brief.cta} · ${brief.contact}`], { family: "DM Sans", size: 38, weight: 800, fill: P.nuit, anchor: "middle" })]),
    ];
  } else {
    doc.meta.direction = { id: dir, nom: "Contemporary Art Direction", partPhoto: [0.4, 0.6], justification: [
      "La photo devient un objet posé et incliné (carte à ombre portée) sur un fond clair : composition asymétrique.", "Un mot géant en filigrane donne l'échelle sans concurrencer le produit.",
      "Les atouts sont reliés au produit par des traits fins : le client voit l'objet et son explication en même temps.", "Le prix en chiffres condensés géants occupe le bas gauche, l'action le bas droit."] };
    doc.canvas.bg = P.papier;
    const rot = graine % 2 ? 3 : -3;
    const box: Box = { x: 120, y: 200, w: 840, h: 740 };
    const h = hero(box, { rot, shadow: true, radius: 18 });
    const centre = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
    const rotP = (x: number, y: number) => { const r = (rot * Math.PI) / 180, dx = x - centre.x, dy = y - centre.y; return { x: centre.x + dx * Math.cos(r) - dy * Math.sin(r), y: centre.y + dx * Math.sin(r) + dy * Math.cos(r) }; };
    const sj = sujetDansDoc(h, a);
    const anc = [0.78, 0.5, 0.22].map((u, i) => rotP(sj.x + sj.w * u, sj.y + sj.h * (0.7 + 0.08 * i)));
    const ft: Font = { family: "DM Sans", size: 54, weight: 800, fill: P.encre, caps: true };
    const t = ajuster(brief.accroche, 900, 2, 54, 40, ft);
    const lab: Obj[] = [];
    for (const [i, e] of brief.etiquettes.slice(0, 3).entries()) {
      const f = sans(30, P.encre, 600); const y = 1030 + i * 62, x0 = 600;
      lab.push(T("label", { x: x0, y, w: 440, h: 36 }, [e], f));
      lab.push({ id: `lead${i}`, kind: "line", role: "leader", x1: x0 - 12, y1: y + 20, x2: anc[i]!.x, y2: anc[i]!.y, stroke: P.accentFonce, w: 2, dot: true });
    }
    doc.layers = [
      L("L0", "Filigrane", [T("ghost", { x: -16, y: 150, w: 1100, h: 400 }, [brief.produit.split(" ")[0]!.slice(0, 7)], { family: "Anton", size: 400, weight: 400, fill: P.accentFonce, caps: true }, { opacity: 0.13 })]),
      L("L1", "Photo", [{ id: "decale", kind: "shape", role: "decor", shape: "rect", box: { x: box.x + 28, y: box.y + 28, w: box.w, h: box.h }, fill: P.accentFonce, rot, radius: 18 }, h]),
      L("L2", "Texte", [
        T("brand", { x: 60, y: 54, w: 700, h: 30 }, [brief.marque], sans(26, P.encre, 700, { caps: true, tracking: 6 })),
        T("title", { x: 60, y: 90, w: 900, h: t.lines.length * t.size * 1.06 }, t.lines, { ...ft, size: t.size }),
        T("label", { x: 60, y: 968, w: 300, h: 40 }, ["dès"], { family: "DM Sans", size: 38, weight: 700, fill: P.encre }),
        T("price", { x: 60, y: 1020, w: 520, h: 210 }, [prix], { family: "Anton", size: 200, weight: 400, fill: P.accentFonce }, { bind: "brief.prix" }),
        T("cta", { x: 60, y: 1260, w: 960, h: 40 }, [`${brief.cta} · ${brief.contact}`], sans(30, P.encre, 700)),
        ...lab,
      ]),
    ];
  }
  return doc;
}
