/**
 * Transforme un contenu en fichier HTML autonome, téléchargeable et partageable.
 * Tout texte est échappé : il vient du client ou d'un modèle.
 */
import { echapper, lignes, photosSures } from "./base";
import { positionObjet } from "./cadrage";
import type { Bloc, Contenu } from "./contenu";
import { illustration } from "./art";
import { scriptsVisuel } from "./scripts";
import { PALETTES, graineDe, styleDe, urlPolices } from "./style";
import { visuel } from "./visuel";
import { afficheStudio, URL_POLICES_STUDIO } from "@/modules/studio/application/affiche";

export interface Habillage {
  readonly format: string;
  readonly marque: string;
  readonly whatsapp: string;
  readonly lien: string;
  /** Images en data: URL, ajoutées dans le navigateur du client. */
  readonly photos: string[];
  readonly plan?: string;
}

export { echapper, lignes };

/** Avatar abstrait tiré d'un nom : illustre sans inventer de personne réelle. */
export function avatar(nom: string, taille = 56): string {
  const n = [...nom].reduce((t, c) => (t * 31 + c.charCodeAt(0)) >>> 0, 7);
  const [fond, , accent] = PALETTES[n % PALETTES.length] ?? PALETTES[0];
  return `<svg class="avatar" width="${taille}" height="${taille}" viewBox="0 0 64 64" aria-hidden="true"><circle cx="32" cy="32" r="32" fill="${accent}"/><circle cx="32" cy="${23 + (n % 5)}" r="${11 + (n % 4)}" fill="${fond}"/><path d="M${8 + (n % 6)} 60Q32 ${28 + (n % 9)} ${56 - (n % 6)} 60Z" fill="${fond}"/></svg>`;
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

/** Image de page : `object-position` garde le sujet dans le cadre quand le CSS recadre. */
const img = (src: string) => `<img src="${src}" alt="" style="object-position:${positionObjet(src)}">`;

function section(b: Bloc, photo: string | undefined, rang: number, art: string, livre: { marque: string; titre: string; total: number } | null): string {
  const tableau = b.tableau.length
    ? `<table>${b.tableau.map((l, i) => `<tr>${l.map((c) => (i ? `<td>${echapper(c)}</td>` : `<th>${echapper(c)}</th>`)).join("")}</tr>`).join("")}</table>`
    : "";
  const numero = String(rang).padStart(2, "0");
  // Sans photo, un bandeau typographique prend sa place : aucune page ne reste nue.
  const tete = photo
    ? `<figure class="tete">${img(photo)}<b>${numero}</b></figure>`
    : `<figure class="tete art">${art}<b>${numero}</b></figure>`;
  const long = b.texte.length > 360;
  const courant = livre ? `<div class="courant"><span>${echapper(livre.marque)} / ${echapper(livre.titre.slice(0, 40))}</span><span>${echapper(b.rubrique ?? "")}</span></div>` : "";
  const pied = livre ? `<div class="pied-page"><span>${echapper(livre.marque)}</span><span>${String(rang + 2).padStart(2, "0")} / ${String(livre.total).padStart(2, "0")}</span></div>` : "";
  return `<section class="article">${courant}${tete}<div class="corps">${b.rubrique ? `<small class="rubrique">${echapper(b.rubrique)}</small>` : ""}<h2>${echapper(b.titre)}</h2>${b.texte ? `<p class="texte${long ? " cols" : ""}">${echapper(b.texte)}</p>` : ""}${b.citation ? `<blockquote class="citation">${echapper(b.citation)}</blockquote>` : ""}${b.points.length ? `<ul>${b.points.map((p, i) => `<li><i>${i + 1}</i><span>${echapper(p)}</span></li>`).join("")}</ul>` : ""}${b.graphe ? graphe(b.graphe) : ""}${tableau}</div>${pied}</section>`;
}

/** Feuilletage : une section par page, tournée au bouton ou au doigt. À l'impression, tout s'affiche. */
const SCRIPT_LIVRE = `(function(){var p=[].slice.call(document.querySelectorAll('.page')),i=0,x=null,n=document.querySelector('.folio');function aller(k){i=Math.max(0,Math.min(p.length-1,k));p.forEach(function(e,j){e.classList.toggle('tournee',j<i);e.classList.toggle('active',j===i)});n.textContent=(i+1)+' / '+p.length}document.querySelector('.prec').onclick=function(){aller(i-1)};document.querySelector('.suiv').onclick=function(){aller(i+1)};addEventListener('keydown',function(e){if(e.key==='ArrowRight')aller(i+1);if(e.key==='ArrowLeft')aller(i-1)});addEventListener('touchstart',function(e){x=e.touches[0].clientX});addEventListener('touchend',function(e){var d=e.changedTouches[0].clientX-x;if(Math.abs(d)>50)aller(i+(d<0?1:-1))});aller(0)})()`;

const SCRIPT_REVELE = `if('IntersectionObserver'in window&&!matchMedia('(prefers-reduced-motion: reduce)').matches){document.body.classList.add('anime');var o=new IntersectionObserver(function(l){l.forEach(function(e){if(e.isIntersecting){e.target.classList.add('vu');o.unobserve(e.target)}})},{threshold:.08});document.querySelectorAll('section').forEach(function(s){o.observe(s)})}`;

export const estLivre = (format: string, plan?: string): boolean =>
  format === "magazine" || format === "brochure" || (format === "document" && plan === "prestige");

export const estVisuel = (format: string): boolean => ["flyer", "affiche", "publicite", "carrousel"].includes(format);

export function rendre(c: Contenu, h: Habillage): string {
  const style = styleDe(c.graine ?? graineDe(h.marque + c.titre), h.format);
  const [fond, encre, accent] = style.couleurs;
  const photos = photosSures(h.photos);
  const numero = h.whatsapp.replace(/\D/g, "");
  const lien = /^https?:\/\//i.test(h.lien.trim()) ? h.lien.trim() : "";
  let corps: string;
  // Affiche d'une seule image : le moteur Studio la dessine quand la photo porte sa grille d'analyse.
  let studio: { svg: string; direction: string } | null = null;

  if (estVisuel(h.format)) {
    const carrousel = h.format === "carrousel";
    const total = carrousel ? c.blocs.length + 1 : 1;
    const commun = { marque: h.marque, contact: numero, total, style };
    const photo = (i: number) => photos[i % (photos.length || 1)];
    const p0 = photos[0];
    if (!carrousel && p0) studio = afficheStudio({ contenu: c, marque: h.marque, whatsapp: h.whatsapp, photo: p0, graine: c.graine ?? graineDe(h.marque + c.titre) });
    const pages = carrousel
      ? [
          visuel({ ...commun, rang: 0, surtitre: "", titre: c.titre, texte: c.accroche, points: [], bouton: "", photo: photo(0) }),
          ...c.blocs.map((b, i) => {
            const fin = i === c.blocs.length - 1;
            return visuel({ ...commun, rang: i + 1, surtitre: "", titre: b.titre, texte: b.points.length > 2 ? "" : b.texte, points: b.points.slice(0, 3), bouton: fin ? c.appel : "", photo: photo(i + 1) });
          }),
        ]
      : studio ? [studio.svg] : [visuel({ ...commun, rang: 0, surtitre: c.blocs.length > 1 ? "" : (c.blocs[0]?.titre ?? ""), titre: c.titre, texte: c.accroche, points: c.blocs.flatMap((b) => b.points).slice(0, h.format === "flyer" ? 4 : 3), bouton: c.appel, photo: photo(0) })];
    corps = pages.map((s, i) => `<div class="visuel">${s}<button onclick="png(${i})">Télécharger en PNG</button></div>`).join("") + `<p class="centre"><button onclick="pdf(this)">Télécharger en PDF${total > 1 ? " (toutes les images)" : ""}</button></p>`+(h.plan === "prestige" && !studio ? `<p class="centre"><button onclick="video(this)">Télécharger la vidéo animée</button></p>` : "");
  } else {
    const contact = h.format === "pageVente"
      ? `<section class="contact"><h2>${echapper(c.appel)}</h2>${numero ? `<form onsubmit="event.preventDefault();location.href='https://wa.me/${numero}?text='+encodeURIComponent('Bonjour, je suis '+this.nom.value+'. '+this.msg.value)"><input name="nom" placeholder="Votre nom" required><textarea name="msg" placeholder="Votre message" required></textarea><button>Envoyer sur WhatsApp</button></form>` : ""}${lien ? `<p><a class="bouton" href="${echapper(lien)}">Visiter notre site</a></p>` : ""}</section>`
      : "";
    const catalogue = h.format === "pageVente" && photos.length > 1 ? `<section><h2>Catalogue</h2><div class="catalogue">${photos.map((p) => `${img(p)}`).join("")}</div></section>` : "";
    const couverture = `<header class="couverture">${photos[0] ? `${img(photos[0])}` : `<div class="fond-art">${illustration(style, c.graine ?? graineDe(h.marque + c.titre), 0, 900, 1200)}</div>`}<div><small>${echapper(h.marque)}</small><h1>${echapper(c.titre)}</h1><p>${echapper(c.accroche)}</p></div></header>`;
    // Une photo une page sur deux au moins, en réutilisant celles du client.
    const reste = photos.slice(1).length ? photos.slice(1) : photos;
    const graine = c.graine ?? graineDe(h.marque + c.titre);
    const livreCtx = estLivre(h.format, h.plan) ? { marque: h.marque, titre: c.titre, total: c.blocs.length + 3 } : null;
    const sections = c.blocs.map((bloc, i) => section(bloc, h.format !== "pageVente" && (i + style.rythme) % 2 === 0 ? reste[Math.floor(i / 2) % (reste.length || 1)] : undefined, i + 1, illustration(style, graine, i + 1), livreCtx));
    const dos = `<section class="dos"><small>${echapper(h.marque)}</small><h2>${echapper(c.appel)}</h2>${numero ? `<a class="bouton" href="https://wa.me/${numero}">WhatsApp · ${numero}</a>` : ""}${lien ? `<a class="site" href="${echapper(lien)}">${echapper(lien.replace(/^https?:\/\//i, ""))}</a>` : ""}</section>`;
    if (estLivre(h.format, h.plan)) {
      const sommaire = `<section class="table-matieres"><h2>Sommaire</h2><ol class="sommaire">${c.blocs.map((x, k) => `<li data-p="${String(k + 3).padStart(2, "0")}"><span>${echapper(x.titre)}${x.rubrique ? `<em>${echapper(x.rubrique)}</em>` : ""}</span></li>`).join("")}</ol></section>`;
      const pages = [couverture, sommaire, ...sections, dos];
      corps = `<main class="livre">${pages.map((p) => `<div class="page">${p}</div>`).join("")}</main><nav><button class="prec" aria-label="Page précédente">‹</button><span class="folio"></span><button class="suiv" aria-label="Page suivante">›</button><button onclick="print()">PDF</button></nav>`;
    } else {
      corps = `${couverture}${sections.join("")}${catalogue}${h.format === "pageVente" ? contact : dos}<button class="imprimer" onclick="print()">Enregistrer en PDF</button>`;
    }
  }

  const livre = !estVisuel(h.format) && estLivre(h.format, h.plan);
  const script = estVisuel(h.format) ? scriptsVisuel(style, studio ? URL_POLICES_STUDIO : undefined) : livre ? SCRIPT_LIVRE : SCRIPT_REVELE;
  return `<!doctype html><html lang="fr"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${echapper(c.titre)}</title><link rel="stylesheet" href="${studio ? URL_POLICES_STUDIO : urlPolices(style)}"><style>
:root{--f:${fond};--e:${encre};--a:${accent}}*{box-sizing:border-box}body{margin:0;background:var(--e);color:#1b1b1b;font:17px/1.7 Inter,Arial,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
h1,h2{font-family:"${style.police.titre}",${style.police.repli};line-height:1.1;letter-spacing:-.01em}h1{font-size:clamp(38px,9vw,76px);margin:18px 0}h2{color:var(--f);font-size:clamp(28px,5vw,40px);margin:.2em 0 .6em}
.couverture{position:relative;min-height:92vh;display:flex;align-items:flex-end;overflow:hidden;color:var(--e);background:radial-gradient(90% 60% at 90% 0,${accent}77,transparent),var(--f)}
.couverture:before{content:"";position:absolute;width:90vmin;height:90vmin;right:-30vmin;top:-20vmin;border-radius:50%;border:1px solid var(--a);box-shadow:0 0 0 8vmin ${accent}18,0 0 0 17vmin ${accent}0d;animation:souffle 9s ease-in-out infinite alternate}
.couverture>img{position:absolute;inset:0;width:100%;height:100%;max-height:none;margin:0;border-radius:0;animation:zoom 14s ease-out both}.couverture>img+div{background:linear-gradient(transparent,${fond}f2 55%)}
.couverture>div{position:relative;width:100%;padding:90px max(22px,calc(50% - 380px)) 52px;animation:monte 1.1s cubic-bezier(.2,.7,.2,1) both}
.couverture small{display:flex;align-items:center;gap:12px;color:var(--a);letter-spacing:.25em;text-transform:uppercase;font-weight:700}
section,.contact{position:relative;max-width:800px;margin:0 auto;padding:40px 22px}.texte{white-space:pre-line;font-size:18px}img{display:block;width:100%;max-height:440px;object-fit:cover;border-radius:18px;margin:14px 0 18px}
.article{padding:0 0 40px}.corps{padding:0 28px}.tete{position:relative;margin:0 0 26px;height:min(46vh,420px);overflow:hidden;background:var(--f)}.tete img{height:100%;max-height:none;margin:0;border-radius:0}.tete b{position:absolute;left:28px;bottom:-8px;font:700 118px/1 "${style.police.titre}",Georgia;color:var(--a);text-shadow:0 8px 30px #0008}
.art{height:230px}.art:before,.art:after{content:"";position:absolute;border-radius:50%}.art0:before{width:420px;height:420px;right:-90px;top:-190px;border:60px solid ${accent}33}.art0:after{width:150px;height:150px;right:120px;top:60px;background:var(--a)}.art1{background:linear-gradient(120deg,var(--f) 55%,${accent})}.art1:before{width:520px;height:520px;right:-160px;top:-130px;border:2px solid #fff5;box-shadow:0 0 0 46px #ffffff10,0 0 0 100px #ffffff0a}.art2{background:repeating-linear-gradient(135deg,var(--f) 0 34px,${fond}e6 34px 68px)}.art2:after{width:300px;height:300px;right:-60px;bottom:-170px;background:var(--a)}
ul{list-style:none;padding:0}ul li{display:flex;gap:14px;align-items:center;padding:15px 18px;margin:10px 0;background:#fff;color:#1b1b1b;border-radius:16px;box-shadow:0 14px 30px -22px #0009}ul li i{flex:none;display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:var(--f);color:var(--a);font:700 15px/1 Inter,Arial}
.table-matieres{counter-reset:s}.sommaire{list-style:none;padding:0}.sommaire li{counter-increment:s;display:flex;gap:18px;align-items:baseline;box-shadow:none;background:none;border-radius:0;margin:0;padding:15px 0;border-bottom:1px solid #8884;font:700 21px/1.35 "${style.police.titre}",Georgia}.sommaire li:before{content:attr(data-p);color:var(--a);font-size:30px}
.dos{max-width:none;min-height:78vh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:20px;text-align:center;background:radial-gradient(80% 60% at 50% 0,${accent}55,transparent),var(--f);color:var(--e)}.dos h2{color:var(--e);font-size:clamp(34px,7vw,60px);margin:0}.dos small{letter-spacing:.3em;text-transform:uppercase;color:var(--a);font-weight:800}.dos .bouton{background:var(--a);color:var(--f)}.dos .site{color:var(--e)}
table{width:100%;border-collapse:collapse;border-radius:12px;overflow:hidden;box-shadow:0 16px 34px -24px #0008;background:#fff}th{background:var(--f);color:var(--e)}th,td{padding:12px;text-align:left;font-size:15px;border-bottom:1px solid #8883}
.graphe{width:100%;margin:18px 0;background:#fff;border-radius:16px;padding:12px;box-shadow:0 20px 40px -28px #0008}.barre{transform-origin:0 220px;animation:pousse 1.1s cubic-bezier(.2,.7,.2,1) both}.trace{stroke-dasharray:1;animation:trace 2s ease-out both}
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
.illu{display:block;width:100%;height:100%}.tete.art{height:min(46vh,420px)}.tete.art .illu{position:absolute;inset:0}.tete.art b{z-index:1;color:var(--e);text-shadow:0 6px 24px #0007}
.couverture .fond-art{position:absolute;inset:0}.couverture .fond-art:after{content:"";position:absolute;inset:0;background:linear-gradient(0deg,${fond}f2 0,${fond}99 38%,transparent 70%)}
.courant,.pied-page{display:flex;justify-content:space-between;gap:12px;padding:16px 28px;font:700 11px/1.2 Inter,Arial,sans-serif;letter-spacing:.2em;text-transform:uppercase;color:var(--f);opacity:.7}.pied-page{border-top:1px solid #8884;margin:18px 28px 0;padding:14px 0 18px}
.rubrique{display:inline-block;margin:0 0 6px;font:800 12px/1 Inter,Arial,sans-serif;letter-spacing:.24em;text-transform:uppercase;color:var(--a);filter:brightness(.8)}
.texte.cols{columns:2 240px;column-gap:30px;text-align:justify;hyphens:auto;font-size:16px;line-height:1.65}.texte.cols:first-letter{float:left;font:700 64px/.9 "${style.police.titre}",${style.police.repli};padding:6px 10px 0 0;color:var(--a);filter:brightness(.85)}
.citation{margin:22px 0;padding:22px 26px;background:var(--f);color:var(--e);border-left:6px solid var(--a);border-radius:${Math.min(style.arrondi, 18)}px;font:italic 700 clamp(19px,3.4vw,26px)/1.4 "${style.police.titre}",${style.police.repli}}.citation:before{content:"“ ";color:var(--a)}.citation:after{content:" ”";color:var(--a)}
.sommaire li span{display:flex;flex-direction:column}.sommaire li em{font:600 12px/1.4 Inter,Arial,sans-serif;letter-spacing:.18em;text-transform:uppercase;color:var(--a);filter:brightness(.8);font-style:normal;margin-top:2px}
ul li,.graphe,table,button,.bouton{border-radius:${Math.min(style.arrondi, 24)}px}h1,h2{text-transform:${style.police.capitales ? "uppercase" : "none"}}
@page{size:A4;margin:0}
@media print{.texte,.corps li{font-size:21px}.corps h2{font-size:44px}button,form,nav{display:none!important}*{animation:none!important;transition:none!important}html,body{width:210mm}.livre{height:auto;overflow:visible;perspective:none}.page{position:static;opacity:1!important;transform:none!important;overflow:visible;break-after:page;min-height:292mm;display:flex;flex-direction:column}.page>*{flex:1;width:100%}.couverture{min-height:292mm;break-after:page}.page .couverture{min-height:292mm}.article,.table-matieres,.dos{max-width:none;min-height:292mm;break-before:page;break-inside:avoid;opacity:1!important;transform:none!important}.page .article,.page .table-matieres,.page .dos{break-before:auto}.article{display:flex;flex-direction:column;padding:0}.tete{height:112mm;flex:none}.art{height:86mm}.corps{flex:1;display:flex;flex-direction:column;justify-content:center;padding:0 16mm 12mm}.table-matieres{padding:22mm 18mm;display:flex;flex-direction:column;justify-content:center}section{opacity:1!important;transform:none!important}}
</style></head><body>${corps}<script>${script}</script></body></html>`;
}
