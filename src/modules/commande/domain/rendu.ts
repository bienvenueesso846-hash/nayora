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
  readonly plan?: string;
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

/** Avatar abstrait tiré d'un nom : illustre sans inventer de personne réelle. */
export function avatar(nom: string, taille = 56): string {
  const n = [...nom].reduce((t, c) => (t * 31 + c.charCodeAt(0)) >>> 0, 7);
  const [fond, , accent] = PALETTES[n % PALETTES.length] ?? PALETTES[0];
  return `<svg class="avatar" width="${taille}" height="${taille}" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="${accent}"/><circle cx="32" cy="${23 + (n % 5)}" r="${11 + (n % 4)}" fill="${fond}"/><path d="M${8 + (n % 6)} 60Q32 ${28 + (n % 9)} ${56 - (n % 6)} 60Z" fill="${fond}"/></svg>`;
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
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1350" width="1080" height="1350" font-family="Arial,sans-serif"><defs><radialGradient id="h" cx="85%" cy="10%" r="85%"><stop offset="0" stop-color="${accent}" stop-opacity=".45"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient><linearGradient id="b" x1="0" y1="0" x2="0" y2="1"><stop offset=".55" stop-color="#000" stop-opacity="0"/><stop offset="1" stop-color="#000" stop-opacity=".45"/></linearGradient></defs><rect width="1080" height="1350" fill="${fond}"/><rect width="1080" height="1350" fill="url(#h)"/><g class="orbes" fill="none" stroke="${accent}" stroke-opacity=".28" stroke-width="2"><circle cx="1010" cy="1080" r="260"/><circle cx="1010" cy="1080" r="350"/><circle cx="1010" cy="1080" r="440"/></g><rect width="1080" height="1350" fill="url(#b)"/><rect x="36" y="36" width="1008" height="1278" fill="none" stroke="${accent}" stroke-opacity=".5" stroke-width="2"/><g class="entree">${image}${corps}</g><rect class="pouls" x="80" y="1190" width="920" height="90" rx="45" fill="${accent}"/><text x="540" y="1247" text-anchor="middle" font-size="34" font-weight="700" fill="${fond}">${echapper(pied.slice(0, 46))}</text><text x="1000" y="104" text-anchor="end" font-size="28" fill="${encre}">${folio}</text></svg>`;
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
      ? `<polyline class="trace" pathLength="1" fill="none" stroke="var(--a)" stroke-width="5" points="${points.map((p) => `${p.x},${p.y}`).join(" ")}"/>`
      : points.map((p) => `<rect x="${p.x - pas * 0.3}" y="${p.y}" width="${pas * 0.6}" height="${220 - p.y}" fill="var(--a)" class="barre" style="animation-delay:${Math.round(p.x)}ms"/>`).join("")) +
      points.map((p) => `<text x="${p.x}" y="${p.y - 8}" text-anchor="middle" font-size="15">${p.d.valeur}</text><text x="${p.x}" y="244" text-anchor="middle" font-size="12">${echapper(p.d.label.slice(0, 11))}</text>`).join("");
  }
  return `<svg viewBox="0 0 600 260" class="graphe">${dessin}</svg>`;
}

function section(b: Bloc, photo: string | undefined, rang: number): string {
  const tableau = b.tableau.length
    ? `<table>${b.tableau.map((l, i) => `<tr>${l.map((c) => (i ? `<td>${echapper(c)}</td>` : `<th>${echapper(c)}</th>`)).join("")}</tr>`).join("")}</table>`
    : "";
  return `<section><span class="rang">${String(rang).padStart(2, "0")}</span>${photo ? `<img src="${photo}" alt="">` : ""}<h2>${echapper(b.titre)}</h2><p>${echapper(b.texte)}</p>${b.points.length ? `<ul>${b.points.map((p) => `<li>${echapper(p)}</li>`).join("")}</ul>` : ""}${b.graphe ? graphe(b.graphe) : ""}${tableau}</section>`;
}

const SCRIPT_PNG = `function png(i){var s=document.querySelectorAll('.visuel>svg')[i];var u=URL.createObjectURL(new Blob([new XMLSerializer().serializeToString(s)],{type:'image/svg+xml'}));var m=new Image();m.onload=function(){var c=document.createElement('canvas');c.width=1080;c.height=1350;c.getContext('2d').drawImage(m,0,0);var a=document.createElement('a');a.href=c.toDataURL('image/png');a.download='nayora-'+(i+1)+'.png';a.click();URL.revokeObjectURL(u)};m.src=u}`;

/** Vidéo (MP4 si le navigateur le permet, sinon WebM) : chaque visuel avec zoom lent et fondu. */
const SCRIPT_VIDEO = `function video(b){if(!window.MediaRecorder){alert('Vidéo non prise en charge par ce navigateur. Essayez Chrome.');return}var svgs=[].slice.call(document.querySelectorAll('.visuel>svg'));b.disabled=true;b.textContent='Enregistrement…';Promise.all(svgs.map(function(s){return new Promise(function(ok,ko){var m=new Image();m.onload=function(){ok(m)};m.onerror=ko;m.src='data:image/svg+xml;charset=utf-8,'+encodeURIComponent(new XMLSerializer().serializeToString(s))})})).then(function(ims){var c=document.createElement('canvas');c.width=720;c.height=900;var x=c.getContext('2d');var type=['video/mp4','video/webm;codecs=vp9','video/webm'].filter(function(t){return MediaRecorder.isTypeSupported(t)})[0];var r=new MediaRecorder(c.captureStream(30),{mimeType:type,videoBitsPerSecond:5000000}),parts=[],D=ims.length>1?2600:6000,t0=null;r.ondataavailable=function(e){parts.push(e.data)};r.onstop=function(){var a=document.createElement('a');a.href=URL.createObjectURL(new Blob(parts,{type:type}));a.download='nayora.'+(type.indexOf('mp4')>0?'mp4':'webm');a.click();b.disabled=false;b.textContent='Télécharger en vidéo'};function img(t){var i=Math.min(ims.length-1,Math.floor(t/D)),p=(t-i*D)/D,z=1+.06*p;x.fillStyle='#000';x.fillRect(0,0,720,900);x.globalAlpha=Math.min(1,p*5);x.drawImage(ims[i],360-360*z,450-450*z,720*z,900*z);x.globalAlpha=1}r.start();requestAnimationFrame(function f(n){if(t0===null)t0=n;var t=n-t0;if(t>=D*ims.length){r.stop();return}img(t);requestAnimationFrame(f)})}).catch(function(){b.disabled=false;b.textContent='Vidéo impossible'})}`;

/** Feuilletage : une section par page, tournée au bouton ou au doigt. À l'impression, tout s'affiche. */
const SCRIPT_LIVRE = `(function(){var p=[].slice.call(document.querySelectorAll('.page')),i=0,x=null,n=document.querySelector('.folio');function aller(k){i=Math.max(0,Math.min(p.length-1,k));p.forEach(function(e,j){e.classList.toggle('tournee',j<i);e.classList.toggle('active',j===i)});n.textContent=(i+1)+' / '+p.length}document.querySelector('.prec').onclick=function(){aller(i-1)};document.querySelector('.suiv').onclick=function(){aller(i+1)};addEventListener('keydown',function(e){if(e.key==='ArrowRight')aller(i+1);if(e.key==='ArrowLeft')aller(i-1)});addEventListener('touchstart',function(e){x=e.touches[0].clientX});addEventListener('touchend',function(e){var d=e.changedTouches[0].clientX-x;if(Math.abs(d)>50)aller(i+(d<0?1:-1))});aller(0)})()`;

const SCRIPT_REVELE = `if('IntersectionObserver'in window&&!matchMedia('(prefers-reduced-motion: reduce)').matches){document.body.classList.add('anime');var o=new IntersectionObserver(function(l){l.forEach(function(e){if(e.isIntersecting){e.target.classList.add('vu');o.unobserve(e.target)}})},{threshold:.08});document.querySelectorAll('section').forEach(function(s){o.observe(s)})}`;

export const estLivre = (format: string, plan?: string): boolean =>
  format === "magazine" || format === "brochure" || (format === "document" && plan === "prestige");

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
    corps = pages.map((s, i) => `<div class="visuel">${s}<button onclick="png(${i})">Télécharger en PNG</button></div>`).join("") + (h.plan === "prestige" ? `<p class="centre"><button onclick="video(this)">Télécharger en vidéo</button></p>` : "");
  } else {
    const contact = h.format === "pageVente"
      ? `<section class="contact"><h2>${echapper(c.appel)}</h2>${numero ? `<form onsubmit="event.preventDefault();location.href='https://wa.me/${numero}?text='+encodeURIComponent('Bonjour, je suis '+this.nom.value+'. '+this.msg.value)"><input name="nom" placeholder="Votre nom" required><textarea name="msg" placeholder="Votre message" required></textarea><button>Envoyer sur WhatsApp</button></form>` : ""}${lien ? `<p><a class="bouton" href="${echapper(lien)}">Visiter notre site</a></p>` : ""}</section>`
      : `${numero ? `<p class="contact">WhatsApp : <a href="https://wa.me/${numero}">${numero}</a></p>` : ""}${lien ? `<p class="contact"><a href="${echapper(lien)}">${echapper(lien)}</a></p>` : ""}`;
    const catalogue = h.format === "pageVente" && photos.length > 1 ? `<section><h2>Catalogue</h2><div class="catalogue">${photos.map((p) => `<img src="${p}" alt="">`).join("")}</div></section>` : "";
    const couverture = `<header class="couverture">${photos[0] ? `<img src="${photos[0]}" alt="">` : ""}<div><small>${avatar(h.marque, 44)}${echapper(h.marque)}</small><h1>${echapper(c.titre)}</h1><p>${echapper(c.accroche)}</p></div></header>`;
    const sections = c.blocs.map((bloc, i) => section(bloc, h.format === "pageVente" ? undefined : photos[i + 1], i + 1));
    if (estLivre(h.format, h.plan)) {
      const sommaire = `<section><h2>Sommaire</h2><ol class="sommaire">${c.blocs.map((x) => `<li>${echapper(x.titre)}</li>`).join("")}</ol></section>`;
      const pages = [couverture, sommaire, ...sections, `<section>${contact || `<h2>${echapper(c.appel)}</h2>`}</section>`];
      corps = `<main class="livre">${pages.map((p) => `<div class="page">${p}</div>`).join("")}</main><nav><button class="prec" aria-label="Page précédente">‹</button><span class="folio"></span><button class="suiv" aria-label="Page suivante">›</button><button onclick="print()">PDF</button></nav>`;
    } else {
      corps = `${couverture}${sections.join("")}${catalogue}${contact}<button class="imprimer" onclick="print()">Enregistrer en PDF</button>`;
    }
  }

  const livre = !estVisuel(h.format) && estLivre(h.format, h.plan);
  const script = estVisuel(h.format) ? `${SCRIPT_PNG};${SCRIPT_VIDEO}` : livre ? SCRIPT_LIVRE : SCRIPT_REVELE;
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${echapper(c.titre)}</title><link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700&family=Playfair+Display:ital,wght@0,700;1,700&display=swap"><style>
:root{--f:${fond};--e:${encre};--a:${accent}}*{box-sizing:border-box}body{margin:0;background:var(--e);color:#1b1b1b;font:17px/1.7 Inter,Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
h1,h2{font-family:"Playfair Display",Georgia,serif;line-height:1.1;letter-spacing:-.01em}h1{font-size:clamp(38px,9vw,76px);margin:18px 0}h2{color:var(--f);font-size:clamp(28px,5vw,40px);margin:.2em 0 .6em}
.couverture{position:relative;min-height:92vh;display:flex;align-items:flex-end;overflow:hidden;color:var(--e);background:radial-gradient(90% 60% at 90% 0,${accent}77,transparent),var(--f)}
.couverture:before{content:"";position:absolute;width:90vmin;height:90vmin;right:-30vmin;top:-20vmin;border-radius:50%;border:1px solid var(--a);box-shadow:0 0 0 8vmin ${accent}18,0 0 0 17vmin ${accent}0d;animation:souffle 9s ease-in-out infinite alternate}
.couverture>img{position:absolute;inset:0;width:100%;height:100%;max-height:none;margin:0;border-radius:0;animation:zoom 14s ease-out both}.couverture>img+div{background:linear-gradient(transparent,${fond}f2 55%)}
.couverture>div{position:relative;width:100%;padding:90px max(22px,calc(50% - 380px)) 52px;animation:monte 1.1s cubic-bezier(.2,.7,.2,1) both}
.couverture small{display:flex;align-items:center;gap:12px;color:var(--a);letter-spacing:.25em;text-transform:uppercase;font-weight:700}
section,.contact{position:relative;max-width:800px;margin:0 auto;padding:40px 22px}section p{white-space:pre-line}section>p:first-of-type:first-letter{float:left;font:700 3.4em/.85 "Playfair Display",Georgia;padding:6px 8px 0 0;color:var(--f)}
.rang{font:italic 700 20px "Playfair Display",Georgia;color:var(--a);border-bottom:3px solid var(--a)}img{display:block;width:100%;max-height:440px;object-fit:cover;border-radius:18px;margin:14px 0 18px;box-shadow:0 30px 50px -30px #000a}
ul{list-style:none;padding:0}ul li{padding:12px 16px;margin:8px 0;background:#fff;color:#1b1b1b;border-left:4px solid var(--a);border-radius:10px;box-shadow:0 12px 26px -20px #0008}
table{width:100%;border-collapse:collapse;border-radius:12px;overflow:hidden;box-shadow:0 16px 34px -24px #0008;background:#fff}th{background:var(--f);color:var(--e)}th,td{padding:12px;text-align:left;font-size:15px;border-bottom:1px solid #8883}
.graphe{width:100%;margin:18px 0;background:#fff;border-radius:16px;padding:12px;box-shadow:0 20px 40px -28px #0008}.barre{transform-origin:0 220px;animation:pousse 1.1s cubic-bezier(.2,.7,.2,1) both}.trace{stroke-dasharray:1;animation:trace 2s ease-out both}
.sommaire li{font:700 21px/2 "Playfair Display",Georgia;border-bottom:1px solid #8884}
.catalogue{display:grid;grid-template-columns:repeat(auto-fit,minmax(200px,1fr));gap:14px}input,textarea{display:block;width:100%;padding:14px;margin:8px 0;font:inherit;border:1px solid #8888;border-radius:12px}
button,.bouton{display:inline-block;background:var(--f);color:var(--e);border:1px solid var(--a);border-radius:99px;padding:14px 26px;font:700 16px Inter,Arial;text-decoration:none;cursor:pointer}.imprimer{display:block;margin:30px auto}.centre{text-align:center}
.visuel{max-width:540px;margin:0 auto 30px;padding:12px;text-align:center}.visuel>svg{width:100%;height:auto;display:block;margin-bottom:14px;border-radius:14px;box-shadow:0 36px 60px -30px #000c}
.entree{animation:monte 1.2s cubic-bezier(.2,.7,.2,1) both}.orbes{transform-origin:1010px 1080px;animation:souffle 7s ease-in-out infinite alternate}.pouls{animation:pouls 2s ease-in-out infinite alternate}
.anime section{opacity:0;transform:translateY(30px);transition:.8s}.anime section.vu{opacity:1;transform:none}.anime section:not(.vu) .barre,.anime section:not(.vu) .trace{animation-play-state:paused}
.livre{position:relative;height:calc(100vh - 78px);perspective:1800px;overflow:hidden}.page{position:absolute;inset:0;overflow-y:auto;background:var(--e);transform-origin:left;transition:transform .8s cubic-bezier(.4,0,.2,1),opacity .8s;backface-visibility:hidden;opacity:0;pointer-events:none}
.page.active{opacity:1;pointer-events:auto;z-index:2}.page.active~.page{opacity:1}.page.tournee{transform:rotateY(-105deg);z-index:3}.page:not(.active):not(.tournee){z-index:1;opacity:0}.page.active+.page{opacity:1}.page .couverture{min-height:100%}
nav{height:78px;display:flex;gap:14px;align-items:center;justify-content:center;background:var(--f);color:var(--e)}
@keyframes monte{from{opacity:0;transform:translateY(40px)}}@keyframes zoom{from{transform:scale(1.15)}}@keyframes souffle{to{transform:scale(1.08)}}@keyframes pouls{to{opacity:.82}}@keyframes pousse{from{transform:scaleY(0)}}@keyframes trace{from{stroke-dashoffset:1}}
@media(prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important}}
@media print{button,form,nav{display:none!important}*{animation:none!important;transition:none!important}.livre{height:auto;overflow:visible}.page{position:static;opacity:1!important;transform:none!important;overflow:visible;break-after:page}.couverture{min-height:95vh}section{break-inside:avoid;opacity:1!important;transform:none!important}}
</style></head><body>${corps}<script>${script}</script></body></html>`;
}
