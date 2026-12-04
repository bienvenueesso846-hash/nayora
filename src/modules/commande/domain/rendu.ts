/**
 * Transforme un contenu en fichier HTML autonome, téléchargeable et partageable.
 * Tout texte est échappé : il vient du client ou d'un modèle.
 */
import type { Bloc, Contenu } from "./contenu";

export interface Habillage {
  readonly format: string;
  readonly marque: string;
  readonly whatsapp: string;
  readonly lien: string;
  /** Images en data: URL, ajoutées dans le navigateur du client. */
  readonly photos: string[];
}

const PALETTES = [
  ["#0f3d31", "#f6f0e2", "#e9b949"], ["#121c3d", "#eef1ff", "#6fd0f2"], ["#3a1440", "#fbf0fb", "#f08fb4"],
  ["#17130d", "#f8f4ec", "#d6b25e"], ["#7a2414", "#fff5ee", "#ffd27a"],
] as const;

export const echapper = (s: string): string =>
  s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

/** Même marque, mêmes couleurs ; marques différentes, couleurs variées. */
const palette = (marque: string) => PALETTES[[...marque].reduce((n, c) => n + c.charCodeAt(0), 0) % PALETTES.length] ?? PALETTES[0];

const photosSures = (p: string[]) => p.filter((u) => /^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(u));

export function lignes(texte: string, parLigne: number): string[] {
  const sortie: string[] = [];
  for (const mot of texte.split(/\s+/).filter(Boolean)) {
    const derniere = sortie[sortie.length - 1];
    if (derniere !== undefined && derniere.length + mot.length < parLigne) sortie[sortie.length - 1] = `${derniere} ${mot}`;
    else sortie.push(mot.length > parLigne ? `${mot.slice(0, parLigne - 1)}…` : mot);
  }
  return sortie;
}

/** Visuel 1080 × 1350 en SVG : exportable en PNG sans bibliothèque. */
function visuel(h: Habillage, titre: string, points: string[], pied: string, photo: string | undefined, folio: string): string {
  const [fond, encre, accent] = palette(h.marque);
  let y = 0;
  const bloc = (texte: string, taille: number, parLigne: number, max: number, couleur: string, style = "") =>
    lignes(texte, parLigne).slice(0, max).map((l) => {
      y += taille * 1.18;
      return `<text x="80" y="${y}" font-size="${taille}" fill="${couleur}" ${style}>${echapper(l)}</text>`;
    }).join("");

  y = 70;
  let corps = bloc(h.marque.toUpperCase(), 34, 40, 1, accent, 'letter-spacing="6" font-weight="700"');
  const haut = y + 35;
  const hauteurImage = photo ? 470 : 150;
  const image = photo
    ? `<image href="${photo}" x="80" y="${haut}" width="920" height="${hauteurImage}" preserveAspectRatio="xMidYMid slice"/>`
    : `<circle cx="860" cy="${haut + 75}" r="75" fill="${accent}"/><rect x="80" y="${haut + 60}" width="620" height="14" fill="${accent}" opacity=".5"/>`;
  y = haut + hauteurImage + 20;
  corps += bloc(titre, photo ? 82 : 100, photo ? 21 : 17, 4, encre, 'font-family="Georgia,serif" font-weight="700"');
  y += 20;
  for (const p of points.slice(0, photo ? 3 : 7)) {
    if (y > 1140) break;
    corps += photo ? bloc(`• ${p}`, 36, 48, 2, encre) : bloc(`• ${p}`, 48, 36, 3, encre);
    y += photo ? 8 : 30;
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1350" width="1080" height="1350" font-family="Arial,sans-serif"><rect width="1080" height="1350" fill="${fond}"/>${image}${corps}<rect x="80" y="1210" width="920" height="90" rx="45" fill="${accent}"/><text x="540" y="1267" text-anchor="middle" font-size="34" font-weight="700" fill="${fond}">${echapper(pied.slice(0, 46))}</text><text x="1000" y="104" text-anchor="end" font-size="28" fill="${encre}">${folio}</text></svg>`;
}

function graphe(g: NonNullable<Bloc["graphe"]>): string {
  const max = Math.max(...g.donnees.map((d) => d.valeur), 1);
  const pas = 600 / g.donnees.length;
  let dessin = "";
  if (g.type === "anneau") {
    const total = g.donnees.reduce((n, d) => n + d.valeur, 0) || 1;
    let debut = 0;
    dessin = g.donnees.map((d, i) => {
      const part = (d.valeur / total) * 100;
      const arc = `<circle cx="150" cy="130" r="80" fill="none" stroke="var(--a)" stroke-opacity="${1 - i * 0.11}" stroke-width="44" pathLength="100" stroke-dasharray="${part} ${100 - part}" stroke-dashoffset="${-debut}"/><text x="300" y="${40 + i * 28}" font-size="17">${echapper(d.label)} : ${d.valeur}</text>`;
      debut += part;
      return arc;
    }).join("");
  } else {
    const points = g.donnees.map((d, i) => ({ x: i * pas + pas / 2, y: 220 - (d.valeur / max) * 180, d }));
    dessin = (g.type === "courbe"
      ? `<polyline fill="none" stroke="var(--a)" stroke-width="5" points="${points.map((p) => `${p.x},${p.y}`).join(" ")}"/>`
      : points.map((p) => `<rect x="${p.x - pas * 0.3}" y="${p.y}" width="${pas * 0.6}" height="${220 - p.y}" fill="var(--a)"/>`).join("")) +
      points.map((p) => `<text x="${p.x}" y="${p.y - 8}" text-anchor="middle" font-size="15">${p.d.valeur}</text><text x="${p.x}" y="244" text-anchor="middle" font-size="12">${echapper(p.d.label.slice(0, 11))}</text>`).join("");
  }
  return `<svg viewBox="0 0 600 260" class="graphe">${dessin}</svg>`;
}

function section(b: Bloc, photo: string | undefined): string {
  const tableau = b.tableau.length
    ? `<table>${b.tableau.map((l, i) => `<tr>${l.map((c) => (i ? `<td>${echapper(c)}</td>` : `<th>${echapper(c)}</th>`)).join("")}</tr>`).join("")}</table>`
    : "";
  return `<section>${photo ? `<img src="${photo}" alt="">` : ""}<h2>${echapper(b.titre)}</h2><p>${echapper(b.texte)}</p>${b.points.length ? `<ul>${b.points.map((p) => `<li>${echapper(p)}</li>`).join("")}</ul>` : ""}${b.graphe ? graphe(b.graphe) : ""}${tableau}</section>`;
}

const SCRIPT_PNG = `function png(i){var s=document.querySelectorAll('.visuel svg')[i];var u=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(s)],{type:'image/svg+xml'}));var m=new Image();m.onload=function(){var c=document.createElement('canvas');c.width=1080;c.height=1350;c.getContext('2d').drawImage(m,0,0);var a=document.createElement('a');a.href=c.toDataURL('image/png');a.download='nayora-'+(i+1)+'.png';a.click();URL.revokeObjectURL(u)};m.src=u}`;

export const estVisuel = (format: string): boolean => ["flyer", "affiche", "publicite", "carrousel"].includes(format);

export function rendre(c: Contenu, h: Habillage): string {
  const [fond, encre, accent] = palette(h.marque);
  const photos = photosSures(h.photos);
  const numero = h.whatsapp.replace(/\D/g, "");
  const lien = /^https?:\/\//i.test(h.lien.trim()) ? h.lien.trim() : "";
  let corps: string;

  if (estVisuel(h.format)) {
    const pied = numero ? `${c.appel} · ${numero}` : c.appel;
    const pages = h.format === "carrousel"
      ? [visuel(h, c.titre, [c.accroche], "Glissez →", photos[0], "1"),
         ...c.blocs.map((b, i) => visuel(h, b.titre, [b.texte, ...b.points].filter(Boolean), i === c.blocs.length - 1 ? pied : "Glissez →", photos[(i + 1) % (photos.length || 1)], String(i + 2)))]
      : [visuel(h, c.titre, [c.accroche, ...c.blocs.flatMap((b) => b.points)].filter(Boolean), pied, photos[0], "")];
    corps = pages.map((s, i) => `<div class="visuel">${s}<button onclick="png(${i})">Télécharger en PNG</button></div>`).join("");
  } else {
    const contact = h.format === "pageVente"
      ? `<section class="contact"><h2>${echapper(c.appel)}</h2>${numero ? `<form onsubmit="event.preventDefault();location.href='https://wa.me/${numero}?text='+encodeURIComponent('Bonjour, je suis '+this.nom.value+'. '+this.msg.value)"><input name="nom" placeholder="Votre nom" required><textarea name="msg" placeholder="Votre message" required></textarea><button>Envoyer sur WhatsApp</button></form>` : ""}${lien ? `<p><a class="bouton" href="${echapper(lien)}">Visiter notre site</a></p>` : ""}</section>`
      : `${numero ? `<p class="contact">WhatsApp : <a href="https://wa.me/${numero}">${numero}</a></p>` : ""}${lien ? `<p class="contact"><a href="${echapper(lien)}">${echapper(lien)}</a></p>` : ""}`;
    const catalogue = h.format === "pageVente" && photos.length > 1 ? `<section><h2>Catalogue</h2><div class="catalogue">${photos.map((p) => `<img src="${p}" alt="">`).join("")}</div></section>` : "";
    corps = `<header>${photos[0] ? `<img src="${photos[0]}" alt="">` : ""}<small>${echapper(h.marque)}</small><h1>${echapper(c.titre)}</h1><p>${echapper(c.accroche)}</p></header>${c.blocs.map((b, i) => section(b, h.format === "pageVente" ? undefined : photos[i + 1])).join("")}${catalogue}${contact}<button class="imprimer" onclick="print()">Enregistrer en PDF</button>`;
  }

  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${echapper(c.titre)}</title><style>
:root{--f:${fond};--e:${encre};--a:${accent}}*{box-sizing:border-box}body{margin:0;background:var(--e);color:#1b1b1b;font:17px/1.65 Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
header{background:var(--f);color:var(--e);padding:48px max(20px,calc(50% - 380px))}header small{color:var(--a);letter-spacing:.2em;text-transform:uppercase}h1,h2{font-family:Georgia,serif;line-height:1.15}h1{font-size:clamp(32px,7vw,60px);margin:12px 0}h2{color:var(--f);border-bottom:3px solid var(--a);padding-bottom:8px}
section,.contact{max-width:800px;margin:0 auto;padding:22px 20px}section p{white-space:pre-line}img{display:block;width:100%;max-height:420px;object-fit:cover;border-radius:14px;margin-bottom:18px}
table{width:100%;border-collapse:collapse}th{background:var(--f);color:var(--e)}th,td{border:1px solid #8885;padding:8px;text-align:left;font-size:15px}.graphe{width:100%;margin:12px 0}
.catalogue{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:12px}input,textarea{display:block;width:100%;padding:13px;margin:8px 0;font:inherit;border:1px solid #8888;border-radius:10px}
button,.bouton{display:inline-block;background:var(--f);color:var(--e);border:0;border-radius:99px;padding:14px 26px;font:700 16px Arial;text-decoration:none;cursor:pointer}.imprimer{display:block;margin:24px auto}
.visuel{max-width:540px;margin:0 auto 28px;padding:12px;text-align:center}.visuel svg{width:100%;height:auto;display:block;margin-bottom:12px}
@media print{button,form{display:none!important}section{break-inside:avoid}}</style></head><body>${corps}${estVisuel(h.format) ? `<script>${SCRIPT_PNG}</script>` : ""}</body></html>`;
}
