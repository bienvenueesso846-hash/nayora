/**
 * Vrai fichier Word (.docx, ZIP de fichiers XML). Contrairement à une page web
 * renommée « .doc », il s'ouvre dans Word, Google Docs et les applications mobiles.
 */
import { photosSures } from "./base";
import { sansMarque } from "./cadrage";
import type { Contenu } from "./contenu";
import { graineDe, styleDe } from "./style";

const enc = new TextEncoder();
const xml = (s: string) => s.replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c] ?? c).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, "");

const TABLE_CRC = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    t[n] = c >>> 0;
  }
  return t;
})();
const crc32 = (o: Uint8Array): number => {
  let c = 0xffffffff;
  for (const b of o) c = (TABLE_CRC[(c ^ b) & 0xff] ?? 0) ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
};

/** Archive ZIP sans compression : suffisante, et sans dépendance. */
export function zip(fichiers: { nom: string; donnees: Uint8Array }[]): Uint8Array {
  const morceaux: Uint8Array[] = [];
  const centrale: Uint8Array[] = [];
  let decalage = 0;
  const u16 = (v: number) => [v & 255, (v >> 8) & 255];
  const u32 = (v: number) => [v & 255, (v >> 8) & 255, (v >> 16) & 255, (v >>> 24) & 255];
  for (const f of fichiers) {
    const nom = enc.encode(f.nom);
    const crc = crc32(f.donnees);
    const commun = [...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(f.donnees.length), ...u32(f.donnees.length), ...u16(nom.length), ...u16(0)];
    const local = new Uint8Array([0x50, 0x4b, 3, 4, ...commun, ...nom]);
    centrale.push(new Uint8Array([0x50, 0x4b, 1, 2, ...u16(20), ...commun, ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(decalage), ...nom]));
    morceaux.push(local, f.donnees);
    decalage += local.length + f.donnees.length;
  }
  const taille = centrale.reduce((t, c) => t + c.length, 0);
  const fin = new Uint8Array([0x50, 0x4b, 5, 6, 0, 0, 0, 0, ...u16(fichiers.length), ...u16(fichiers.length), ...u32(taille), ...u32(decalage), 0, 0]);
  const tout = new Uint8Array(decalage + taille + fin.length);
  let p = 0;
  for (const m of [...morceaux, ...centrale, fin]) { tout.set(m, p); p += m.length; }
  return tout;
}

function octets(base64: string): Uint8Array {
  const b = atob(base64);
  return Uint8Array.from(b, (c) => c.charCodeAt(0));
}

/** Largeur et hauteur d'un JPEG, lues dans son en-tête. */
export function dimensionsJpeg(o: Uint8Array): { l: number; h: number } | null {
  for (let i = 2; i + 9 < o.length && o[i] === 0xff; ) {
    const m = o[i + 1] ?? 0;
    if (m >= 0xc0 && m <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(m)) return { h: ((o[i + 5] ?? 0) << 8) | (o[i + 6] ?? 0), l: ((o[i + 7] ?? 0) << 8) | (o[i + 8] ?? 0) };
    i += 2 + (((o[i + 2] ?? 0) << 8) | (o[i + 3] ?? 0));
  }
  return null;
}

const hex = (c: string) => c.replace("#", "").toUpperCase();

export function documentDocx(c: Contenu, h: { format?: string; marque: string; whatsapp: string; lien: string; photos: string[] }): Uint8Array {
  const style = styleDe(c.graine ?? graineDe(h.marque + c.titre), h.format);
  const fond = hex(style.couleurs[0]);
  const accent = hex(style.couleurs[2]);
  const images: { nom: string; donnees: Uint8Array; l: number; h: number }[] = [];
  for (const p of photosSures(h.photos)) {
    const u = sansMarque(p);
    if (!u.startsWith("data:image/jpeg;base64,")) continue;
    const donnees = octets(u.slice(23));
    const d = dimensionsJpeg(donnees);
    if (d && d.l > 0 && d.h > 0) images.push({ nom: `image${images.length + 1}.jpg`, donnees, ...d });
  }
  const liens: string[] = [];
  const numero = h.whatsapp.replace(/\D/g, "");
  const site = /^https?:\/\//i.test(h.lien.trim()) ? h.lien.trim() : "";

  const run = (t: string, o: { taille?: number; gras?: boolean; couleur?: string; police?: string; majuscules?: boolean; espace?: number } = {}) =>
    `<w:r><w:rPr>${o.police ? `<w:rFonts w:ascii="${o.police}" w:hAnsi="${o.police}"/>` : ""}${o.gras ? "<w:b/>" : ""}${o.majuscules ? "<w:caps/>" : ""}${o.couleur ? `<w:color w:val="${o.couleur}"/>` : ""}${o.espace ? `<w:spacing w:val="${o.espace}"/>` : ""}${o.taille ? `<w:sz w:val="${o.taille}"/>` : ""}</w:rPr><w:t xml:space="preserve">${xml(t)}</w:t></w:r>`;
  const para = (contenu: string, o: { style?: string; apres?: number; avant?: number; retrait?: number; bordure?: boolean; centre?: boolean; saut?: boolean } = {}) =>
    `<w:p><w:pPr>${o.style ? `<w:pStyle w:val="${o.style}"/>` : ""}${o.saut ? "<w:pageBreakBefore/>" : ""}${o.bordure ? `<w:pBdr><w:bottom w:val="single" w:sz="18" w:space="4" w:color="${accent}"/></w:pBdr>` : ""}<w:spacing w:before="${o.avant ?? 0}" w:after="${o.apres ?? 140}"/>${o.retrait ? `<w:ind w:left="${o.retrait}" w:hanging="300"/>` : ""}${o.centre ? '<w:jc w:val="center"/>' : ""}</w:pPr>${contenu}</w:p>`;
  const image = (i: number) => {
    const m = images[i % (images.length || 1)];
    if (!m) return "";
    const cx = 5900000;
    const cy = Math.min(4300000, Math.round((cx * m.h) / m.l));
    const largeur = cy === 4300000 ? Math.round((4300000 * m.l) / m.h) : cx;
    const n = images.indexOf(m) + 1;
    return para(`<w:r><w:drawing><wp:inline distT="0" distB="0" distL="0" distR="0"><wp:extent cx="${largeur}" cy="${cy}"/><wp:docPr id="${n}" name="Photo ${n}"/><a:graphic xmlns:a="http://schemas.openxmlformats.org/drawingml/2006/main"><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:pic xmlns:pic="http://schemas.openxmlformats.org/drawingml/2006/picture"><pic:nvPicPr><pic:cNvPr id="${n}" name="${m.nom}"/><pic:cNvPicPr/></pic:nvPicPr><pic:blipFill><a:blip r:embed="rIdImg${n}"/><a:stretch><a:fillRect/></a:stretch></pic:blipFill><pic:spPr><a:xfrm><a:off x="0" y="0"/><a:ext cx="${largeur}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></pic:spPr></pic:pic></a:graphicData></a:graphic></wp:inline></w:drawing></w:r>`, { centre: true, apres: 200 });
  };
  const tableau = (lignes: string[][]) =>
    `<w:tbl><w:tblPr><w:tblW w:w="5000" w:type="pct"/><w:tblBorders>${["top", "left", "bottom", "right", "insideH", "insideV"].map((b) => `<w:${b} w:val="single" w:sz="4" w:color="BBBBBB"/>`).join("")}</w:tblBorders><w:tblCellMar><w:top w:w="80" w:type="dxa"/><w:left w:w="120" w:type="dxa"/><w:bottom w:w="80" w:type="dxa"/><w:right w:w="120" w:type="dxa"/></w:tblCellMar></w:tblPr>${lignes.map((l, i) => `<w:tr>${l.map((v) => `<w:tc><w:tcPr>${i ? "" : `<w:shd w:val="clear" w:color="auto" w:fill="${fond}"/>`}</w:tcPr>${para(run(v, i ? {} : { gras: true, couleur: "FFFFFF" }), { apres: 0 })}</w:tc>`).join("")}</w:tr>`).join("")}</w:tbl>${para("", { apres: 160 })}`;
  const lienXml = (cible: string, texte: string) => {
    liens.push(cible);
    return `<w:hyperlink r:id="rIdLien${liens.length}">${run(texte, { couleur: accent, gras: true })}</w:hyperlink>`;
  };

  let corps = para(run(h.marque, { taille: 22, gras: true, couleur: accent, majuscules: true, espace: 60 }), { apres: 400 });
  corps += para(run(c.titre, { taille: 60, gras: true, couleur: fond, police: "Georgia" }), { style: "Title", apres: 200 });
  corps += para(run(c.accroche, { taille: 28, couleur: "555555" }), { apres: 320 });
  if (images.length) corps += image(0);
  corps += para(run("Sommaire", { taille: 36, gras: true, couleur: fond, police: "Georgia" }), { style: "Heading1", saut: true, bordure: true });
  c.blocs.forEach((b, i) => { corps += para(run(`${String(i + 1).padStart(2, "0")}   `, { gras: true, couleur: accent, taille: 26 }) + run(b.titre, { taille: 26 }), { apres: 120 }); });
  c.blocs.forEach((b, i) => {
    corps += para(run(b.titre, { taille: 36, gras: true, couleur: fond, police: "Georgia" }), { style: "Heading1", saut: true, bordure: true, apres: 200 });
    if (images.length > 1 && i % 2 === 0) corps += image(1 + Math.floor(i / 2));
    for (const ligne of b.texte.split(/\n+/).filter(Boolean)) corps += para(run(ligne, { taille: 24 }));
    for (const p of b.points) corps += para(run("●  ", { couleur: accent, taille: 20 }) + run(p, { taille: 24 }), { retrait: 420, apres: 90 });
    if (b.graphe) corps += tableau([["Élément", "Valeur"], ...b.graphe.donnees.map((d) => [d.label, String(d.valeur)])]);
    if (b.tableau.length) corps += tableau(b.tableau);
  });
  corps += para(run(c.appel, { taille: 40, gras: true, couleur: fond, police: "Georgia" }), { style: "Heading1", saut: true, bordure: true, apres: 240 });
  if (numero) corps += para(run("WhatsApp : ", { taille: 26 }) + lienXml(`https://wa.me/${numero}`, `+${numero}`));
  if (site) corps += para(lienXml(site, site));

  const NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" xmlns:wp="http://schemas.openxmlformats.org/drawingml/2006/wordprocessingDrawing"';
  const REL = "http://schemas.openxmlformats.org/officeDocument/2006/relationships";
  const t = (s: string) => enc.encode(`<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n${s}`);
  return zip([
    { nom: "[Content_Types].xml", donnees: t('<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Default Extension="jpg" ContentType="image/jpeg"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/></Types>') },
    { nom: "_rels/.rels", donnees: t(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${REL}/officeDocument" Target="word/document.xml"/></Relationships>`) },
    { nom: "word/_rels/document.xml.rels", donnees: t(`<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rIdStyles" Type="${REL}/styles" Target="styles.xml"/>${images.map((m, i) => `<Relationship Id="rIdImg${i + 1}" Type="${REL}/image" Target="media/${m.nom}"/>`).join("")}${liens.map((l, i) => `<Relationship Id="rIdLien${i + 1}" Type="${REL}/hyperlink" Target="${xml(l)}" TargetMode="External"/>`).join("")}</Relationships>`) },
    { nom: "word/styles.xml", donnees: t(`<w:styles xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Calibri" w:hAnsi="Calibri" w:cs="Calibri"/><w:sz w:val="24"/><w:lang w:val="fr-FR"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="140" w:line="300" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style><w:style w:type="paragraph" w:styleId="Title"><w:name w:val="Title"/><w:basedOn w:val="Normal"/><w:qFormat/></w:style><w:style w:type="paragraph" w:styleId="Heading1"><w:name w:val="heading 1"/><w:basedOn w:val="Normal"/><w:next w:val="Normal"/><w:qFormat/><w:pPr><w:keepNext/><w:outlineLvl w:val="0"/></w:pPr></w:style></w:styles>`) },
    { nom: "word/document.xml", donnees: t(`<w:document ${NS}><w:body>${corps}<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="708" w:footer="708" w:gutter="0"/></w:sectPr></w:body></w:document>`) },
    ...images.map((m) => ({ nom: `word/media/${m.nom}`, donnees: m.donnees })),
  ]);
}
