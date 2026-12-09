/** contrôle qualité sur le document (géométrie, typographie, photo, prix, contraste) + boucle de correction bornée. */
import { luminanceRelative } from "./perception";
import type { Analyse, Grille } from "./perception";
import { formatPrix, largeur, sujetDansDoc } from "./composition";
import type { Brief } from "./composition";
import type { Doc, ImageObj, Obj, TextObj } from "./document";

export interface Probleme { niveau: 1 | 2 | 3 | 4 | 5 | 6; gravite: "critique" | "erreur" | "avertissement" | "info"; code: string; message: string; objet?: string }
const rgb = (h: string) => h.match(/\w\w/g)!.slice(0, 3).map((x) => parseInt(x, 16)) as [number, number, number];
const lumH = (h: string) => { const [r, g, b] = rgb(h); return luminanceRelative(r, g, b); };
const ratio = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);

export function bboxTexte(o: TextObj) {
  const w = Math.max(...o.lines.map((l) => largeur(l, o.font))), h = o.lines.length * o.font.size * o.lineHeight;
  const x = o.font.anchor === "middle" ? o.box.x + o.box.w / 2 - w / 2 : o.font.anchor === "end" ? o.box.x + o.box.w - w : o.box.x;
  return { x, y: o.box.y, w, h };
}
const inter = (a: { x: number; y: number; w: number; h: number }, b: { x: number; y: number; w: number; h: number }) => Math.max(0, Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x)) * Math.max(0, Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y));
const tous = (d: Doc) => d.layers.flatMap((l) => (l.visible ? l.objects : []));

/** Luminance de fond sous un texte : on rejoue les objets inférieurs (photo, panneaux, voiles). */
function luminanceSous(d: Doc, a: Analyse, g: Grille, texte: TextObj): number {
  const r = bboxTexte(texte); let L = lumH(d.canvas.bg);
  for (const o of tous(d)) {
    if (o === texte) break;
    if (o.kind === "image") {
      const ib = o.box; if (inter(r, ib) <= 0) continue;
      const u0 = o.view.x + ((r.x - ib.x) / ib.w) * o.view.w, u1 = o.view.x + ((r.x + r.w - ib.x) / ib.w) * o.view.w, v0 = o.view.y + ((r.y - ib.y) / ib.h) * o.view.h, v1 = o.view.y + ((r.y + r.h - ib.y) / ib.h) * o.view.h;
      let s = 0, n = 0;
      for (let y = Math.max(0, Math.floor(v0 * g.h)); y < Math.min(g.h, Math.ceil(v1 * g.h)); y++) for (let x = Math.max(0, Math.floor(u0 * g.w)); x < Math.min(g.w, Math.ceil(u1 * g.w)); x++) { const i = (y * g.w + x) * 4; s += luminanceRelative(g.rgba[i]!, g.rgba[i + 1]!, g.rgba[i + 2]!); n++; }
      if (n) L = s / n; else L = L * 0.3 + 0.0; // zone de fond flouté assombri
    } else if (o.kind === "shape" && (o.role === "panel" || o.role === "scrim") && inter(r, o.box) > 0) {
      if (o.fill.startsWith("url(#")) { const gr = d.gradients.find((x) => `url(#${x.id})` === o.fill)!; const t = Math.max(0, Math.min(1, ((r.y + r.h / 2) - o.box.y) / o.box.h)); const al = gr.fromOpacity + (gr.toOpacity - gr.fromOpacity) * t; L = L * (1 - al) + lumH(gr.to) * al; }
      else if (o.fill !== "none") { const al = o.opacity ?? 1; L = L * (1 - al) + lumH(o.fill) * al; }
    }
  }
  return L;
}

export function controler(d: Doc, a: Analyse, g: Grille, brief: Brief): Probleme[] {
  const P: Probleme[] = [], objs = tous(d), textes = objs.filter((o): o is TextObj => o.kind === "text"), heros = objs.filter((o): o is ImageObj => o.kind === "image");
  const add = (niveau: Probleme["niveau"], gravite: Probleme["gravite"], code: string, message: string, objet?: string) => P.push({ niveau, gravite, code, message, objet });

  // 1 — données et cohérence des prix
  if (!brief.marque || !brief.contact || !(brief.prix.valeur > 0)) add(1, "critique", "DONNEE_MANQUANTE", "Marque, contact ou prix absent.");
  const attendu = formatPrix(brief.prix);
  for (const t of textes) if (t.bind === "brief.prix" && !t.lines.join(" ").includes(attendu)) add(1, "critique", "PRIX_INEXACT", `Le texte « ${t.lines.join(" ")} » ne correspond pas au prix confirmé ${attendu}.`, t.id);
  for (const t of textes) for (const m of t.lines.join(" ").matchAll(/(\d[\d\s]*)\s?(F|FCFA)\b/g)) { const v = Number(m[1]!.replace(/\s/g, "")); if (v !== brief.prix.valeur && !t.bind) add(1, "critique", "PRIX_PARASITE", `Un prix de ${v} F figure dans un texte non lié au prix confirmé.`, t.id); }
  for (const pt of brief.photoTexte ?? []) { const v = Number((pt.match(/\d[\d\s]*/)?.[0] ?? "").replace(/\s/g, "")); if (v && v !== brief.prix.valeur) add(1, "critique", "PRIX_CONFLIT", `La photo affiche « ${pt} » (${v} F) alors que le prix confirmé est ${brief.prix.valeur} F. Confirmation du client requise : livraison bloquée.`); }

  // 2 — géométrie
  for (const t of textes) { const r = bboxTexte(t); if (!t.rot && (r.x < 36 - 1 || r.y < 36 - 1 || r.x + r.w > d.canvas.w - 36 + 1 || r.y + r.h > d.canvas.h - 36 + 1) && t.role !== "ghost") add(2, r.x < 0 || r.x + r.w > d.canvas.w ? "erreur" : "avertissement", "MARGE", `Texte « ${t.lines[0]} » hors des marges de sécurité (36 px).`, t.id); }
  const act = textes.filter((t) => t.role !== "ghost" && !t.rot);
  for (let i = 0; i < act.length; i++) for (let j = i + 1; j < act.length; j++) if (inter(bboxTexte(act[i]!), bboxTexte(act[j]!)) > 4) add(2, "erreur", "CHEVAUCHEMENT", `« ${act[i]!.lines[0]} » et « ${act[j]!.lines[0]} » se chevauchent.`, act[i]!.id);

  for (const t of textes) if (t.container) { const s = objs.find((o) => o.id === t.container); if (s && s.kind === "shape") { const R = (s.box.w / 2) * 0.86, cx = s.box.x + s.box.w / 2, cy = s.box.y + s.box.h / 2, r = bboxTexte(t); const coins: [number, number][] = [[r.x, r.y], [r.x + r.w, r.y], [r.x, r.y + r.h], [r.x + r.w, r.y + r.h]]; if (coins.some(([x, y]) => Math.hypot(x - cx, y - cy) > R)) add(2, "erreur", "HORS_CONTENANT", `« ${t.lines[0]} » dépasse de son sceau.`, t.id); } }
  // 3 — typographie
  for (const t of textes) {
    if (t.role !== "ghost" && t.font.size < 26) add(3, "erreur", "TAILLE_MIN", `Corps ${t.font.size} px sous le minimum de 26 px.`, t.id);
    const r = bboxTexte(t); if (r.w > t.box.w + 2) add(3, "erreur", "DEBORDEMENT", `« ${t.lines[0]} » estimé à ${Math.round(r.w)} px pour une boîte de ${t.box.w} px.`, t.id);
  }
  // 4 — photographie
  for (const h of heros) {
    const sj = sujetDansDoc(h, a), tol = 2;
    if (sj.x < h.box.x - tol || sj.y < h.box.y - tol || sj.x + sj.w > h.box.x + h.box.w + tol || sj.y + sj.h > h.box.y + h.box.h + tol) add(4, "critique", "SUJET_COUPE", "Le sujet détecté dépasse du cadre photo.", h.id);
    const zoom = h.box.w / (h.view.w * a.dims.l); if (zoom > 2.5) add(4, "erreur", "RESOLUTION", `Agrandissement x${zoom.toFixed(1)} : image trop pixelisée.`, h.id); else if (zoom > 1.4) add(4, "avertissement", "RESOLUTION", `Agrandissement x${zoom.toFixed(1)} (source ${a.dims.l}×${a.dims.h}).`, h.id);
  }
  if (a.score.technique < 0.5) add(4, "avertissement", "PHOTO_FAIBLE", `Qualité technique ${a.score.technique} : ${a.verdict[0] ?? "photo médiocre"}.`);
  // 6 — global : contraste, part de photo
  for (const t of textes) { if (t.role === "ghost") continue; const bg = luminanceSous(d, a, g, t), c = ratio(lumH(t.font.fill), bg), grand = t.font.size >= 48 || (t.font.size >= 36 && t.font.weight >= 700); if (c < (grand ? 3 : 4.5)) add(6, "erreur", "CONTRASTE", `« ${t.lines[0]} » : contraste ${c.toFixed(1)}:1 (minimum ${grand ? 3 : 4.5}:1).`, t.id); }
  const part = heros.reduce((s, h) => s + h.box.w * h.box.h, 0) / (d.canvas.w * d.canvas.h), [mn, mx] = d.meta.direction.partPhoto;
  if (part < mn - 0.02 || part > mx + 0.02) add(6, "erreur", "PART_PHOTO", `Photo = ${(part * 100).toFixed(0)} % du canevas, hors de la plage ${mn * 100}–${mx * 100} % de cette direction.`);
  else if (part < 0.5) add(6, "avertissement", "PART_PHOTO", `Photo = ${(part * 100).toFixed(0)} % : la photo doit rester le héros.`);
  const taillePrix = Math.max(0, ...textes.filter((t) => t.role === "price").map((t) => t.font.size)), grandsAutres = textes.filter((t) => t.role !== "price" && t.role !== "ghost").map((t) => t.font.size);
  if (taillePrix < 60 && taillePrix < Math.max(...grandsAutres)) add(6, "avertissement", "HIERARCHIE", "Le prix est moins visible que le titre.");
  return P;
}

export interface Essai { tentative: number; problemes: Probleme[]; corrections: string[] }
/** Corrige ce qui l'est automatiquement (3 essais maximum), journalise tout ; les erreurs de données ne sont jamais « corrigées ». */
export function corriger(d: Doc, a: Analyse, g: Grille, brief: Brief): { essais: Essai[]; final: Probleme[]; livrable: boolean } {
  const essais: Essai[] = []; let probs = controler(d, a, g, brief);
  for (let k = 1; k <= 3; k++) {
    const fix: string[] = [], bloquant = probs.filter((p) => p.gravite === "critique" || p.gravite === "erreur");
    if (!bloquant.some((p) => ["DEBORDEMENT", "HORS_CONTENANT", "CONTRASTE", "TAILLE_MIN", "CHEVAUCHEMENT", "MARGE"].includes(p.code))) { essais.push({ tentative: k, problemes: probs, corrections: [] }); break; }
    for (const p of bloquant) {
      const t = d.layers.flatMap((l) => l.objects).find((o) => o.id === p.objet) as TextObj | undefined; if (!t) continue;
      if (p.code === "HORS_CONTENANT") { const s = Math.max(26, Math.floor(t.font.size * 0.9)); fix.push(`${t.id}: corps ${t.font.size} → ${s} px (contenu dans son sceau)`); t.font = { ...t.font, size: s }; t.box = { ...t.box, y: t.box.y + (t.font.size - s) * 0.4 }; }
      else if (p.code === "DEBORDEMENT") { const s = Math.max(26, Math.floor(t.font.size * (t.box.w / bboxTexte(t).w) * 0.97)); fix.push(`${t.id}: corps ${t.font.size} → ${s} px`); t.font = { ...t.font, size: s }; }
      else if (p.code === "CONTRASTE") {
        const bg = luminanceSous(d, a, g, t), grand = t.font.size >= 48 || (t.font.size >= 36 && t.font.weight >= 700), seuil = grand ? 3 : 4.5;
        const [encre, c] = (["#ffffff", "#111111"] as const).map((h) => [h, ratio(lumH(h), bg)] as const).sort((x, y) => y[1] - x[1])[0]!;
        if (c >= seuil && encre !== t.font.fill) { fix.push(`${t.id}: encre ${t.font.fill} → ${encre} (contraste ${c.toFixed(1)}:1)`); t.font = { ...t.font, fill: encre }; continue; }
        const lay = d.layers.find((l) => l.objects.includes(t))!, r = bboxTexte(t);
        if (!lay.objects.some((o) => o.id === `scrim-${t.id}`)) { lay.objects.splice(lay.objects.indexOf(t), 0, { id: `scrim-${t.id}`, kind: "shape", role: "scrim", shape: "rect", box: { x: r.x - 24, y: r.y - 8, w: r.w + 48, h: r.h + 16 }, fill: "#000000", opacity: 0.5, radius: 40, soft: true }); fix.push(`${t.id}: voile sombre derrière le texte`); }
        else if (t.font.fill !== "#ffffff") { fix.push(`${t.id}: encre → #ffffff`); t.font = { ...t.font, fill: "#ffffff" }; }
      }
    }
    essais.push({ tentative: k, problemes: probs, corrections: fix });
    if (!fix.length) break;
    d.history.push({ rev: d.history.length + 1, auteur: "moteur", action: `corriger:${fix.length}` });
    probs = controler(d, a, g, brief);
  }
  const livrable = !probs.some((p) => p.gravite === "critique" || p.gravite === "erreur");
  return { essais, final: probs, livrable };
}
