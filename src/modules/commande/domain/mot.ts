/**
 * Document Word au format MHTML : Word y lit les images (jointes en parties),
 * ce qu'il ne fait pas avec une page web ordinaire renommée en .doc.
 */
import { echapper, photosSures } from "./base";
import type { Contenu } from "./contenu";
import { graineDe, styleDe } from "./style";

function base64(texte: string): string {
  let binaire = "";
  for (const octet of new TextEncoder().encode(texte)) binaire += String.fromCharCode(octet);
  return btoa(binaire);
}

const couper = (s: string) => s.replace(/.{76}/g, "$&\r\n");

export function documentWord(c: Contenu, h: { format?: string; marque: string; whatsapp: string; lien: string; photos: string[] }): string {
  const style = styleDe(c.graine ?? graineDe(h.marque + c.titre), h.format);
  const [fond, , accent] = style.couleurs;
  const photos = photosSures(h.photos);
  const img = (i: number) => (photos[i] ? `<p align="center"><img width="600" src="photo${i}.jpg"></p>` : "");
  const numero = h.whatsapp.replace(/\D/g, "");
  const lien = /^https?:\/\//i.test(h.lien.trim()) ? h.lien.trim() : "";
  const tableau = (l: string[][]) =>
    `<table width="100%" cellpadding="8" cellspacing="0" style="border-collapse:collapse">${l.map((r, i) => `<tr>${r.map((v) => `<td style="border:1px solid #cccccc${i ? "" : `;background:${fond};color:#ffffff;font-weight:bold`}">${echapper(v)}</td>`).join("")}</tr>`).join("")}</table>`;
  const titreStyle = `font-family:${style.police.titre},Georgia;color:${fond}`;
  const corps = c.blocs.map((b, i) =>
    `<h2 style="${titreStyle};border-bottom:3px solid ${accent}">${echapper(b.titre)}</h2>${img(i + 1)}<p>${echapper(b.texte)}</p>${b.points.length ? `<ul>${b.points.map((p) => `<li>${echapper(p)}</li>`).join("")}</ul>` : ""}${b.graphe ? tableau([["Élément", "Valeur"], ...b.graphe.donnees.map((d) => [d.label, String(d.valeur)])]) : ""}${b.tableau.length ? tableau(b.tableau) : ""}`,
  ).join("");
  const html = `<html><head><meta charset="utf-8"><style>@page{size:A4;margin:2cm}body{font-family:Calibri,Arial;font-size:12pt;line-height:1.5}</style></head><body><p style="color:${accent};letter-spacing:4pt;font-weight:bold">${echapper(h.marque.toUpperCase())}</p><h1 style="${titreStyle};font-size:30pt">${echapper(c.titre)}</h1><p style="font-size:14pt">${echapper(c.accroche)}</p>${img(0)}<br clear="all" style="page-break-before:always"><h2 style="${titreStyle}">Sommaire</h2><ol>${c.blocs.map((b) => `<li>${echapper(b.titre)}</li>`).join("")}</ol>${corps}<h2 style="${titreStyle}">${echapper(c.appel)}</h2>${numero ? `<p>WhatsApp : <a href="https://wa.me/${numero}">${numero}</a></p>` : ""}${lien ? `<p><a href="${echapper(lien)}">${echapper(lien)}</a></p>` : ""}</body></html>`;

  const limite = "----=_NAYORA";
  const partie = (type: string, nom: string, donnees: string) =>
    `--${limite}\r\nContent-Type: ${type}\r\nContent-Transfer-Encoding: base64\r\nContent-Location: file:///C:/nayora/${nom}\r\n\r\n${couper(donnees)}\r\n`;
  return `MIME-Version: 1.0\r\nContent-Type: multipart/related; boundary="${limite}"\r\n\r\n${partie('text/html; charset="utf-8"', "document.htm", base64(html))}${photos.map((p, i) => partie(p.slice(5, p.indexOf(";")), `photo${i}.jpg`, p.slice(p.indexOf(",") + 1))).join("")}--${limite}--\r\n`;
}
