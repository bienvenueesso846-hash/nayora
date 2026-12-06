/**
 * Visuels 1080 × 1350 en SVG. Chaque élément porte `data-l` (son ordre
 * d'apparition) : la vidéo les anime un par un sans second moteur de rendu.
 */
import { ajuster, echapper } from "./base";
import { cadrer, decentree, grosPlan, lirePhoto, photoEnLargeur, ratioSujet } from "./cadrage";
import { motif } from "./art";
import type { Style } from "./style";

export interface Diapo {
  readonly marque: string;
  readonly surtitre: string;
  readonly titre: string;
  readonly texte: string;
  readonly points: string[];
  readonly bouton: string;
  readonly contact: string;
  readonly photo?: string;
  readonly rang: number;
  readonly total: number;
  readonly style: Style;
}

const SANS = "Inter,Arial,sans-serif";

function ecrire(rangs: string[], x: number, y: number, taille: number, interligne: number, attributs: string): string {
  return rangs.map((l, i) => `<text x="${x}" y="${Math.round(y + taille * 0.82 + i * taille * interligne)}" font-size="${taille}" ${attributs}>${echapper(l)}</text>`).join("");
}

export function visuel(d: Diapo): string {
  const st = d.style;
  const [fond, encre, accent] = st.couleurs;
  const police = `'${st.police.titre}',${st.police.repli}`;
  const maj = (t: string) => (st.police.capitales ? t.toUpperCase() : t);
  const n = d.rang;
  const id = (nom: string) => `${nom}${n}`;
  const couverture = n === 0;
  const dernier = n === d.total - 1;
  const points = d.points.filter(Boolean).slice(0, 4);
  // Trois compositions : affiche plein cadre, photo en arche, typographie géante.
  const info = d.photo ? lirePhoto(d.photo) : null;
  const large = d.photo ? photoEnLargeur(d.photo) : false;
  // Sujet haut et étroit : seul cas où une colonne pleine hauteur ne le coupe pas.
  const etroit = info ? ((info.sujet.x1 - info.sujet.x0) * info.l) / ((info.sujet.y1 - info.sujet.y0) * info.h) < 0.62 : false;
  const pose = d.photo
    ? decentree(d.photo) || (!large && d.total === 1 && st.decor % 3 === 0)
      ? "carte"
      : st.mise === 1 && etroit
        ? "split"
        : !large && !grosPlan(d.photo) && (couverture || d.total === 1 || (n + st.rythme) % 2 === 0) ? "plein" : "arche"
    : st.mise === 1 ? "split" : (n + st.rythme) % 2 === 1 || d.total === 1 ? "arche" : "typo";
  // Sans photo, une illustration générée prend la place de l'image.
  const graineArt = d.marque.length * 977 + st.arrondi + st.cadre * 13 + st.decor * 31 + st.puce;
  const sans = !d.photo;
  // Colonne de texte : pleine largeur, ou étroite à côté d'une photo pleine hauteur.
  const split = pose === "split";
  // Affiche d'une seule image : texte condensé, pour que la photo reste la vedette.
  const compact = d.total === 1 && Boolean(d.photo) && pose !== "split" && pose !== "typo";
  const photoDroite = (n + st.rythme) % 2 === 0;
  const X = split && !photoDroite ? 540 : 72;
  const L = split ? 468 : 936;

  const pied = d.bouton
    ? (() => {
        const b = ajuster(split ? d.bouton : d.contact ? `${d.bouton} · ${d.contact}` : d.bouton, L - 96, 1, 40, 26, 0.58);
        return `<g data-l="9" class="pouls"><rect x="${X}" y="1180" width="${L}" height="104" rx="${st.arrondi}" fill="${accent}"/><text x="${X + L / 2}" y="${1232 + Math.round(b.taille * 0.35)}" text-anchor="middle" font-size="${b.taille}" font-weight="700" fill="${fond}">${echapper(b.rangs[0] ?? "")}</text></g>`;
      })()
    : `<g data-l="9"><text x="1008" y="1262" text-anchor="end" font-size="34" font-weight="700" fill="${accent}">Glissez →</text>${Array.from({ length: Math.min(d.total, 12) }, (_, i) => `<rect x="${72 + i * 38}" y="1245" width="${i === n ? 30 : 12}" height="12" rx="6" fill="${i === n ? accent : encre}" opacity="${i === n ? 1 : 0.3}"/>`).join("")}</g>`;

  const entete = (() => {
    const m = ajuster(d.marque.toUpperCase(), 600, 1, 30, 20, 0.82);
    return `<g data-l="1">${[
      `<rect x="72" y="66" width="10" height="44" fill="${accent}"/>`,
      `<rect x="72" y="118" width="86" height="6" fill="${accent}"/>`,
      `<circle cx="82" cy="89" r="12" fill="${accent}"/>`,
    ][st.entete]}<text x="102" y="99" font-size="${m.taille}" font-weight="800" letter-spacing="5" fill="${encre}">${echapper(m.rangs[0] ?? "")}</text>${d.total > 1 ? `<text x="1008" y="99" text-anchor="end" font-size="28" fill="${encre}" opacity=".7">${String(n + 1).padStart(2, "0")} / ${String(d.total).padStart(2, "0")}</text>` : ""}</g>`;
  })();

  // Le bloc de texte est ancré en bas, au-dessus du bouton : jamais de vide entre eux.
  const bas = 1140;
  const hautMin = split ? 230 : pose === "arche" || pose === "carte" ? (points.length ? 590 : 670) : pose === "plein" ? 440 : 190;
  const typo = pose === "typo";
  const titre = ajuster(maj(d.titre), L, compact || pose === "arche" || pose === "carte" ? 2 : typo ? 4 : split ? 5 : 3, compact ? 80 : typo ? 128 : couverture ? 112 : 88, 48, st.police.chasse);
  const chapo = d.texte ? ajuster(d.texte, L - 6, compact ? 2 : points.length ? 3 : 5, typo ? 44 : compact ? 32 : 38, 26, 0.53) : null;
  const lignesPoint = points.map((p) => ajuster(p, L - 136, split ? 3 : 2, split ? 30 : 36, 24, 0.55));
  const hPoint = lignesPoint.map((p) => Math.round(p.rangs.length * p.taille * 1.25 + 38));
  let hTitre = Math.round(titre.rangs.length * titre.taille * 1.08);
  const hChapo = chapo ? Math.round(chapo.rangs.length * chapo.taille * 1.35) + 26 : 0;
  const hPoints = compact ? (points.length ? 100 : 0) : hPoint.reduce((t, h) => t + h + 16, 0) + (points.length ? 20 : 0);
  const hSur = d.surtitre ? 62 : 0;
  const hauteur = hSur + hTitre + hChapo + hPoints;
  const disponible = bas - hautMin;
  const echelle = Math.min(1, disponible / hauteur);
  hTitre = Math.round(hTitre);

  let y = typo ? hautMin + Math.max(0, (disponible - hauteur) / 2) : bas - hauteur * echelle;
  const y0 = y;
  let texte = "";
  const cx = st.centre && !split ? 540 : X;
  const ancre = st.centre && !split ? "middle" : "start";
  if (d.surtitre) {
    const s = ajuster(d.surtitre.toUpperCase(), L - 40, 1, 28, 20, 0.8);
    texte += `<g data-l="2"><text x="${cx}" text-anchor="${ancre}" y="${y + 30}" font-size="${s.taille}" font-weight="800" letter-spacing="6" fill="${accent}">${echapper(s.rangs[0] ?? "")}</text></g>`;
    y += hSur;
  }
  texte += `<g data-l="3">${ecrire(titre.rangs, cx, y, titre.taille, 1.08, `text-anchor="${ancre}" font-family="${police}" font-weight="${st.police.graisse}" fill="${encre}"`)}</g>`;
  y += hTitre;
  if (chapo) {
    texte += `<g data-l="4">${ecrire(chapo.rangs, cx, y + 26, chapo.taille, 1.35, `text-anchor="${ancre}" fill="${encre}" opacity=".88"`)}</g>`;
    y += hChapo;
  }
  if (points.length) y += 20;
  if (compact && points.length) {
    // Une rangée de pastilles : le prix ou l'atout en tête, les autres derrière.
    let taille = 32;
    const largeurs = (t: number) => points.map((p) => Math.round(p.length * t * 0.56 + 52));
    while (taille > 22 && largeurs(taille).reduce((a, b) => a + b + 14, -14) > L) taille -= 2;
    const ws = largeurs(taille);
    const gardes: number[] = [];
    let cumul = 0;
    ws.forEach((w, i) => { if (cumul + w <= L) { gardes.push(i); cumul += w + 14; } });
    const total = cumul - 14;
    let px = st.centre ? 540 - total / 2 : X;
    texte += `<g data-l="5">${gardes.map((i, k) => {
      const w = ws[i] ?? 200;
      const g = `<rect x="${Math.round(px)}" y="${Math.round(y)}" width="${w}" height="64" rx="32" fill="${k === 0 ? accent : encre}" fill-opacity="${k === 0 ? 1 : 0.1}" stroke="${accent}" stroke-width="2"/><text x="${Math.round(px + w / 2)}" y="${Math.round(y + 43)}" text-anchor="middle" font-size="${taille}" font-weight="700" fill="${k === 0 ? fond : encre}">${echapper((points[i] ?? "").slice(0, Math.floor((w - 40) / (taille * 0.56))))}</text>`;
      px += w + 14;
      return g;
    }).join("")}</g>`;
    y += 84;
  }
  if (!compact) lignesPoint.forEach((p, i) => {
    const h = hPoint[i] ?? 80;
    const milieu = y + h / 2;
    const carte = `<rect x="${X}" y="${y}" width="${L}" height="${h}" rx="${Math.min(st.arrondi, 22)}" fill="${encre}" fill-opacity=".09" stroke="${encre}" stroke-opacity=".16"/>`;
    const puce = [
      `${carte}<circle cx="${X + 50}" cy="${milieu}" r="20" fill="${accent}"/><path d="M${X + 40} ${milieu}l7 8 14 -16" fill="none" stroke="${fond}" stroke-width="5" stroke-linecap="round"/>`,
      `<line x1="${X}" x2="${X + L}" y1="${y + h + 8}" y2="${y + h + 8}" stroke="${encre}" stroke-opacity=".22" stroke-width="2"/><text x="${X + 10}" y="${milieu + 17}" font-family="${police}" font-size="50" font-weight="${st.police.graisse}" fill="${accent}">${i + 1}</text>`,
      `${carte}<rect x="${X}" y="${y}" width="12" height="${h}" fill="${accent}"/>`,
      `<rect x="${X}" y="${y}" width="${L}" height="${h}" rx="${Math.min(st.arrondi, 40)}" fill="none" stroke="${accent}" stroke-width="2.5"/><rect x="${X + 36}" y="${milieu - 11}" width="22" height="22" transform="rotate(45 ${X + 47} ${milieu})" fill="${accent}"/>`,
    ][st.puce] ?? carte;
    texte += `<g data-l="${5 + i}">${puce}${ecrire(p.rangs, X + 94, y + 19, p.taille, 1.25, `font-weight="600" fill="${encre}"`)}</g>`;
    y += h + 16;
  });
  if (echelle < 1) texte = `<g transform="translate(${cx * (1 - echelle)} ${y0 * (1 - echelle)}) scale(${echelle})">${texte}</g>`;

  let decor = "";
  if (pose === "plein") {
    const debut = Math.max(0.12, (y0 - 330) / 1350);
    const fin = Math.min(0.92, (y0 + 40) / 1350);
    decor = `<g data-l="0">${cadrer(d.photo ?? "", { x: 0, y: 0, l: 1080, h: 1350 }, { id: id("f"), zone: { x0: 0.04, y0: 0.1, x1: 0.96, y1: Math.max(0.42, Math.min(0.78, (y0 - 30) / 1350)) } })}<rect width="1080" height="1350" fill="url(#${id("v")})"/><rect width="1080" height="240" fill="url(#${id("t")})"/></g><defs><linearGradient id="${id("v")}" x1="0" y1="0" x2="0" y2="1"><stop offset="${debut}" stop-color="${fond}" stop-opacity="0"/><stop offset="${fin}" stop-color="${fond}" stop-opacity=".93"/><stop offset="1" stop-color="${fond}"/></linearGradient><linearGradient id="${id("t")}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${fond}" stop-opacity=".8"/><stop offset="1" stop-color="${fond}" stop-opacity="0"/></linearGradient></defs>`;
  } else if (split) {
    const px = photoDroite ? 600 : 0;
    const bord = photoDroite ? 600 : 480;
    decor = `<g data-l="0"><rect width="1080" height="1350" fill="${fond}"/><rect width="1080" height="1350" fill="url(#${id("h")})"/>${sans ? `<svg x="${px}" y="0" width="480" height="1350" viewBox="0 0 480 1350" preserveAspectRatio="xMidYMid slice">${motif(st, graineArt, n, 480, 1350)}</svg>` : cadrer(d.photo ?? "", { x: px, y: 0, l: 480, h: 1350 }, { id: id("f"), marge: 0.04 })}<rect x="${bord - (photoDroite ? 6 : 0)}" y="0" width="6" height="1350" fill="${accent}"/><rect x="${px}" width="480" height="260" fill="url(#${id("t")})"/></g><defs><linearGradient id="${id("t")}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${fond}" stop-opacity=".85"/><stop offset="1" stop-color="${fond}" stop-opacity="0"/></linearGradient></defs>`;
  } else if (pose === "arche") {
    const hImage = Math.max(380, Math.min(760, Math.round(y0) - 190));
    const b = 150 + hImage;
    const forme = [
      `M72 450Q72 150 372 150H1008V${b - 60}Q1008 ${b} 948 ${b}H72Z`,
      `M110 150H970Q1008 150 1008 188V${b - 38}Q1008 ${b} 970 ${b}H110Q72 ${b} 72 ${b - 38}V188Q72 150 110 150Z`,
      `M72 150H1008V${b - 90}L72 ${b}Z`,
      `M72 ${b}V430C72 60 1008 60 1008 430V${b}Z`,
      `M150 150H1008V${b - 78}L930 ${b}H72V228Z`,
    ][st.cadre] ?? "";
    // Cadre aux proportions du sujet : un portrait vertical n'est pas étiré en bandeau.
    const lCadre = d.photo ? Math.max(560, Math.min(936, Math.round(hImage * ratioSujet(d.photo) * 1.12))) : 936;
    const sx = lCadre / 936;
    const fx = Math.round((1080 - lCadre) / 2);
    const tf = `translate(${Math.round(fx - 72 * sx)} 0) scale(${sx} 1)`;
    const halo = lCadre < 900 ? `<g fill="none" stroke="${accent}"><circle cx="540" cy="${150 + hImage / 2}" r="${Math.round(hImage * 0.62)}" stroke-width="2" stroke-opacity=".45"/><circle cx="540" cy="${150 + hImage / 2}" r="${Math.round(hImage * 0.74)}" stroke-width="36" stroke-opacity=".1"/></g>` : "";
    decor = `<g data-l="0"><rect width="1080" height="1350" fill="${fond}"/><rect width="1080" height="1350" fill="url(#${id("h")})"/>${halo}<path d="${forme}" transform="translate(18 18) ${tf}" fill="${accent}"/><clipPath id="${id("c")}"><path d="${forme}" transform="${tf}"/></clipPath>${sans ? `<svg x="72" y="150" width="936" height="${hImage}" viewBox="0 0 936 ${hImage}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id("c")})">${motif(st, graineArt, n, 936, hImage)}</svg>` : `<g clip-path="url(#${id("c")})">${cadrer(d.photo ?? "", { x: fx, y: 150, l: lCadre, h: hImage }, { id: id("f"), zone: { x0: 0.08, y0: 0.12, x1: 0.92, y1: 1 } })}</g>`}</g>`;
  } else {
    const gauche = (n + st.rythme) % 2 ? 80 : 1000;
    const motif = [
      `<g fill="none" stroke="${accent}" class="orbes"><circle cx="${gauche}" cy="200" r="230" stroke-width="70" stroke-opacity=".14"/><circle cx="${gauche}" cy="200" r="370" stroke-width="2" stroke-opacity=".4"/><circle cx="${gauche}" cy="200" r="470" stroke-width="2" stroke-opacity=".2"/></g>`,
      `<g stroke="${accent}" stroke-width="42" opacity=".13">${Array.from({ length: 9 }, (_, i) => `<line x1="${-300 + i * 190}" y1="620" x2="${320 + i * 190}" y2="0"/>`).join("")}</g>`,
      `<g fill="${accent}" opacity=".32">${Array.from({ length: 90 }, (_, i) => `<circle cx="${540 + (i % 10) * 50}" cy="${170 + Math.floor(i / 10) * 50}" r="5"/>`).join("")}</g>`,
      `<g fill="${accent}" class="orbes"><path d="M${gauche - 260} 60C${gauche + 120} -80 ${gauche + 330} 230 ${gauche + 150} 420S${gauche - 380} 520 ${gauche - 260} 60Z" opacity=".2"/><circle cx="${1080 - gauche}" cy="1010" r="190" opacity=".1"/></g>`,
      `<path d="M0 ${150 + n * 12}L1080 0V260L0 560Z" fill="${accent}" opacity=".18"/><path d="M0 610L1080 310" stroke="${accent}" stroke-width="3"/>`,
      `<g stroke="${accent}" stroke-width="3" opacity=".3">${Array.from({ length: 36 }, (_, i) => { const a = (i * Math.PI) / 18; return `<line x1="${Math.round(gauche + 120 * Math.cos(a))}" y1="${Math.round(260 + 120 * Math.sin(a))}" x2="${Math.round(gauche + 520 * Math.cos(a))}" y2="${Math.round(260 + 520 * Math.sin(a))}"/>`; }).join("")}</g>`,
    ][st.decor] ?? "";
    const hCarte = Math.max(380, Math.min(700, Math.round(y0) - 175 - 70));
    const wCarte = d.photo ? Math.max(560, Math.min(820, Math.round((hCarte - 40) * ratioSujet(d.photo) * 1.1) + 40)) : 820;
    const angle = ((n + st.rythme) % 2 ? -1 : 1) * (3.5 + (st.cadre % 3));
    const carte = pose === "carte" && d.photo
      ? `<defs><filter id="${id("o")}" x="-20%" y="-20%" width="140%" height="140%"><feDropShadow dx="0" dy="22" stdDeviation="22" flood-color="#000" flood-opacity=".42"/></filter></defs><g transform="rotate(${-angle * 0.8} 540 ${175 + hCarte / 2})"><rect x="${Math.round((1080 - wCarte) / 2) + 20}" y="190" width="${wCarte}" height="${hCarte}" rx="${Math.min(st.arrondi, 30)}" fill="${accent}" opacity=".9"/></g><g transform="rotate(${angle} 540 ${175 + hCarte / 2})" filter="url(#${id("o")})"><rect x="${Math.round((1080 - wCarte) / 2)}" y="175" width="${wCarte}" height="${hCarte}" rx="${Math.min(st.arrondi, 30)}" fill="#fff"/>${cadrer(d.photo, { x: Math.round((1080 - wCarte) / 2) + 20, y: 195, l: wCarte - 40, h: hCarte - 40 }, { id: id("f"), marge: 0.05 })}<rect x="440" y="150" width="200" height="46" fill="${accent}" opacity=".85" transform="rotate(-3 540 173)"/></g>`
      : "";
    decor = `<g data-l="0"><rect width="1080" height="1350" fill="${fond}"/><rect width="1080" height="1350" fill="url(#${id("h")})"/>${motif}${carte}${carte ? "" : `<text x="1050" y="1120" text-anchor="end" font-family="${police}" font-weight="${st.police.graisse}" font-size="520" fill="${encre}" opacity=".05">${echapper(d.total > 1 ? String(n + 1) : (d.marque[0] ?? "").toUpperCase())}</text>`}</g>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" data-m="${st.mouvement}" viewBox="0 0 1080 1350" width="1080" height="1350" font-family="${SANS}"><defs><radialGradient id="${id("h")}" cx="${dernier ? "15%" : "85%"}" cy="8%" r="90%"><stop offset="0" stop-color="${accent}" stop-opacity=".38"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient></defs><rect width="1080" height="1350" fill="${fond}"/>${decor}${entete}${texte}${pied}</svg>`;
}
