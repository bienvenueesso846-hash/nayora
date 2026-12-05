/**
 * Visuels 1080 × 1350 en SVG. Chaque élément porte `data-l` (son ordre
 * d'apparition) : la vidéo les anime un par un sans second moteur de rendu.
 */
import { ajuster, echapper, enLargeur, palette } from "./base";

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
}

const SERIF = "'Playfair Display',Georgia,serif";
const SANS = "Inter,Arial,sans-serif";

function ecrire(rangs: string[], x: number, y: number, taille: number, interligne: number, attributs: string): string {
  return rangs.map((l, i) => `<text x="${x}" y="${Math.round(y + taille * 0.82 + i * taille * interligne)}" font-size="${taille}" ${attributs}>${echapper(l)}</text>`).join("");
}

export function visuel(d: Diapo): string {
  const [fond, encre, accent] = palette(d.marque);
  const n = d.rang;
  const id = (nom: string) => `${nom}${n}`;
  const couverture = n === 0;
  const dernier = n === d.total - 1;
  const points = d.points.filter(Boolean).slice(0, 4);
  // Trois compositions : affiche plein cadre, photo en arche, typographie géante.
  const pose = d.photo ? (!enLargeur(d.photo) && (couverture || d.total === 1 || n % 2 === 0) ? "plein" : "arche") : "typo";

  const pied = d.bouton
    ? (() => {
        const b = ajuster(d.contact ? `${d.bouton} · ${d.contact}` : d.bouton, 840, 1, 40, 26, 0.58);
        return `<g data-l="9" class="pouls"><rect x="72" y="1180" width="936" height="104" rx="52" fill="${accent}"/><text x="540" y="${1232 + Math.round(b.taille * 0.35)}" text-anchor="middle" font-size="${b.taille}" font-weight="700" fill="${fond}">${echapper(b.rangs[0] ?? "")}</text></g>`;
      })()
    : `<g data-l="9"><text x="1008" y="1262" text-anchor="end" font-size="34" font-weight="700" fill="${accent}">Glissez →</text>${Array.from({ length: Math.min(d.total, 12) }, (_, i) => `<rect x="${72 + i * 38}" y="1245" width="${i === n ? 30 : 12}" height="12" rx="6" fill="${i === n ? accent : encre}" opacity="${i === n ? 1 : 0.3}"/>`).join("")}</g>`;

  const entete = (() => {
    const m = ajuster(d.marque.toUpperCase(), 600, 1, 30, 20, 0.82);
    return `<g data-l="1"><rect x="72" y="66" width="10" height="44" fill="${accent}"/><text x="102" y="99" font-size="${m.taille}" font-weight="800" letter-spacing="5" fill="${encre}">${echapper(m.rangs[0] ?? "")}</text>${d.total > 1 ? `<text x="1008" y="99" text-anchor="end" font-size="28" fill="${encre}" opacity=".7">${String(n + 1).padStart(2, "0")} / ${String(d.total).padStart(2, "0")}</text>` : ""}</g>`;
  })();

  // Le bloc de texte est ancré en bas, au-dessus du bouton : jamais de vide entre eux.
  const bas = 1140;
  const hautMin = pose === "arche" ? (points.length ? 590 : 670) : pose === "plein" ? 440 : 190;
  const typo = pose === "typo";
  const titre = ajuster(d.titre, 936, pose === "arche" ? 2 : typo ? 4 : 3, typo ? 128 : couverture ? 112 : 88, 52, 0.55);
  const chapo = d.texte ? ajuster(d.texte, 930, points.length ? 3 : 5, typo ? 44 : 38, 28, 0.53) : null;
  const lignesPoint = points.map((p) => ajuster(p, 800, 2, 36, 26, 0.55));
  const hPoint = lignesPoint.map((p) => Math.round(p.rangs.length * p.taille * 1.25 + 38));
  let hTitre = Math.round(titre.rangs.length * titre.taille * 1.08);
  const hChapo = chapo ? Math.round(chapo.rangs.length * chapo.taille * 1.35) + 26 : 0;
  const hPoints = hPoint.reduce((t, h) => t + h + 16, 0) + (points.length ? 20 : 0);
  const hSur = d.surtitre ? 62 : 0;
  const hauteur = hSur + hTitre + hChapo + hPoints;
  const disponible = bas - hautMin;
  const echelle = Math.min(1, disponible / hauteur);
  hTitre = Math.round(hTitre);

  let y = typo ? hautMin + Math.max(0, (disponible - hauteur) / 2) : bas - hauteur * echelle;
  const y0 = y;
  let texte = "";
  if (d.surtitre) {
    const s = ajuster(d.surtitre.toUpperCase(), 800, 1, 28, 20, 0.8);
    texte += `<g data-l="2"><text x="72" y="${y + 30}" font-size="${s.taille}" font-weight="800" letter-spacing="6" fill="${accent}">${echapper(s.rangs[0] ?? "")}</text></g>`;
    y += hSur;
  }
  texte += `<g data-l="3">${ecrire(titre.rangs, 72, y, titre.taille, 1.08, `font-family="${SERIF}" font-weight="700" fill="${encre}"`)}</g>`;
  y += hTitre;
  if (chapo) {
    texte += `<g data-l="4">${ecrire(chapo.rangs, 72, y + 26, chapo.taille, 1.35, `fill="${encre}" opacity=".88"`)}</g>`;
    y += hChapo;
  }
  if (points.length) y += 20;
  lignesPoint.forEach((p, i) => {
    const h = hPoint[i] ?? 80;
    texte += `<g data-l="${5 + i}"><rect x="72" y="${y}" width="936" height="${h}" rx="22" fill="${encre}" fill-opacity=".09" stroke="${encre}" stroke-opacity=".16"/><circle cx="122" cy="${y + h / 2}" r="20" fill="${accent}"/><path d="M112 ${y + h / 2}l7 8 14 -16" fill="none" stroke="${fond}" stroke-width="5" stroke-linecap="round"/>${ecrire(p.rangs, 166, y + 19, p.taille, 1.25, `font-weight="600" fill="${encre}"`)}</g>`;
    y += h + 16;
  });
  if (echelle < 1) texte = `<g transform="translate(${72 * (1 - echelle)} ${y0 * (1 - echelle)}) scale(${echelle})">${texte}</g>`;

  let decor = "";
  if (pose === "plein") {
    const debut = Math.max(0.12, (y0 - 330) / 1350);
    const fin = Math.min(0.92, (y0 + 40) / 1350);
    decor = `<g data-l="0"><image href="${d.photo}" x="0" y="0" width="1080" height="1350" preserveAspectRatio="xMidYMid slice"/><rect width="1080" height="1350" fill="url(#${id("v")})"/><rect width="1080" height="240" fill="url(#${id("t")})"/></g><defs><linearGradient id="${id("v")}" x1="0" y1="0" x2="0" y2="1"><stop offset="${debut}" stop-color="${fond}" stop-opacity="0"/><stop offset="${fin}" stop-color="${fond}" stop-opacity=".93"/><stop offset="1" stop-color="${fond}"/></linearGradient><linearGradient id="${id("t")}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${fond}" stop-opacity=".8"/><stop offset="1" stop-color="${fond}" stop-opacity="0"/></linearGradient></defs>`;
  } else if (pose === "arche") {
    const hImage = Math.max(380, Math.min(760, Math.round(y0) - 190));
    const forme = `M72 ${150 + 300}Q72 150 372 150H1008V${150 + hImage - 60}Q1008 ${150 + hImage} 948 ${150 + hImage}H72Z`;
    decor = `<g data-l="0"><rect width="1080" height="1350" fill="${fond}"/><rect width="1080" height="1350" fill="url(#${id("h")})"/><path d="${forme}" transform="translate(18 18)" fill="${accent}"/><clipPath id="${id("c")}"><path d="${forme}"/></clipPath><image href="${d.photo}" x="72" y="150" width="936" height="${hImage}" preserveAspectRatio="xMidYMid slice" clip-path="url(#${id("c")})"/></g>`;
  } else {
    decor = `<g data-l="0"><rect width="1080" height="1350" fill="${fond}"/><rect width="1080" height="1350" fill="url(#${id("h")})"/><g fill="none" stroke="${accent}" class="orbes"><circle cx="${n % 2 ? 80 : 1000}" cy="200" r="230" stroke-width="70" stroke-opacity=".14"/><circle cx="${n % 2 ? 80 : 1000}" cy="200" r="370" stroke-width="2" stroke-opacity=".4"/><circle cx="${n % 2 ? 80 : 1000}" cy="200" r="470" stroke-width="2" stroke-opacity=".2"/></g><text x="1050" y="1120" text-anchor="end" font-family="${SERIF}" font-weight="700" font-size="520" fill="${encre}" opacity=".05">${echapper(d.total > 1 ? String(n + 1) : (d.marque[0] ?? "").toUpperCase())}</text></g>`;
  }

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1080 1350" width="1080" height="1350" font-family="${SANS}"><defs><radialGradient id="${id("h")}" cx="${dernier ? "15%" : "85%"}" cy="8%" r="90%"><stop offset="0" stop-color="${accent}" stop-opacity=".38"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/></radialGradient></defs><rect width="1080" height="1350" fill="${fond}"/>${decor}${entete}${texte}${pied}</svg>`;
}
