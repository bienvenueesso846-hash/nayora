/**
 * Cadrage intelligent des photos du client.
 *
 * 1. `trouverSujet` repère où se trouve le sujet (personne, produit) sur une
 *    petite grille de pixels : fond estimé sur les bords, teintes de peau,
 *    contours, puis plus grande zone d'intérêt.
 * 2. Le résultat voyage dans l'URL de la photo (paramètre de type MIME `nayora`),
 *    sans toucher à la base de données.
 * 3. `cadrer` place la photo dans un cadre sans jamais couper le sujet : zoom
 *    centré sur lui, ou photo entière sur un fond flouté quand le cadre est trop
 *    étroit. Domaine pur : testé sans navigateur.
 */

export interface Sujet {
  readonly x0: number;
  readonly y0: number;
  readonly x1: number;
  readonly y1: number;
}

export interface PhotoInfo {
  readonly src: string;
  readonly l: number;
  readonly h: number;
  readonly sujet: Sujet;
}

const CENTRE: Sujet = { x0: 0.15, y0: 0.1, x1: 0.85, y1: 0.9 };

/* ───────────── Analyse (navigateur : pixels d'une miniature) ───────────── */

/** Pixels RGBA d'une miniature (≈ 64 px de côté) → boîte du sujet, en fractions de l'image. */
export function trouverSujet(rgba: ArrayLike<number>, gl: number, gh: number): Sujet {
  const n = gl * gh;
  const r = (i: number) => rgba[i * 4] ?? 0;
  const g = (i: number) => rgba[i * 4 + 1] ?? 0;
  const b = (i: number) => rgba[i * 4 + 2] ?? 0;
  const lum = (i: number) => 0.299 * r(i) + 0.587 * g(i) + 0.114 * b(i);
  const classe = (i: number) => Math.min(5, Math.floor(r(i) / 43)) * 36 + Math.min(5, Math.floor(g(i) / 43)) * 6 + Math.min(5, Math.floor(b(i) / 43));

  // Fond = couleurs dominantes sur le pourtour de l'image.
  const marge = Math.max(2, Math.round(Math.min(gl, gh) * 0.07));
  const hist = new Float64Array(216);
  let bord = 0;
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gl; x++) {
      if (x < marge || y < marge || x >= gl - marge || y >= gh - marge) {
        hist[classe(y * gl + x)] = (hist[classe(y * gl + x)] ?? 0) + 1;
        bord++;
      }
    }
  }
  const probaFond = (i: number) => {
    const rr = Math.min(5, Math.floor(r(i) / 43));
    const gg = Math.min(5, Math.floor(g(i) / 43));
    const bb = Math.min(5, Math.floor(b(i) / 43));
    let somme = 0;
    for (let dr = -1; dr <= 1; dr++)
      for (let dg = -1; dg <= 1; dg++)
        for (let db = -1; db <= 1; db++) {
          const R = rr + dr, G = gg + dg, B = bb + db;
          if (R >= 0 && R < 6 && G >= 0 && G < 6 && B >= 0 && B < 6) somme += hist[R * 36 + G * 6 + B] ?? 0;
        }
    return somme / Math.max(1, bord);
  };

  const peau = (i: number) => {
    const R = r(i), G = g(i), B = b(i);
    const cb = 128 - 0.1687 * R - 0.3313 * G + 0.5 * B;
    const cr = 128 + 0.5 * R - 0.4187 * G - 0.0813 * B;
    return R > 35 && cb > 75 && cb < 130 && cr > 134 && cr < 175 ? 1 : 0;
  };

  const score = new Float64Array(n);
  for (let y = 0; y < gh; y++) {
    for (let x = 0; x < gl; x++) {
      const i = y * gl + x;
      const dx = x + 1 < gl ? lum(i + 1) - lum(i) : 0;
      const dy = y + 1 < gh ? lum(i + gl) - lum(i) : 0;
      const contour = Math.min(1, Math.hypot(dx, dy) / 40);
      const fond = 1 - Math.min(1, probaFond(i) * 2.2);
      const cx = (x / gl - 0.5) * 2;
      const cy = (y / gh - 0.5) * 2;
      const centre = 0.65 + 0.35 * Math.exp(-(cx * cx + cy * cy) * 0.9);
      score[i] = (0.6 * fond + 0.25 * peau(i) + 0.15 * contour) * centre;
    }
  }

  // Seuil d'Otsu sur le score.
  const cases = new Float64Array(64);
  for (let i = 0; i < n; i++) cases[Math.min(63, Math.floor((score[i] ?? 0) * 64))] = (cases[Math.min(63, Math.floor((score[i] ?? 0) * 64))] ?? 0) + 1;
  let total = n, somme = 0;
  for (let t = 0; t < 64; t++) somme += t * (cases[t] ?? 0);
  let sb = 0, wb = 0, meilleur = 0, seuil = 24;
  for (let t = 0; t < 64; t++) {
    wb += cases[t] ?? 0;
    if (!wb) continue;
    const wf = total - wb;
    if (!wf) break;
    sb += t * (cases[t] ?? 0);
    const mb = sb / wb, mf = (somme - sb) / wf;
    const variance = wb * wf * (mb - mf) * (mb - mf);
    if (variance > meilleur) { meilleur = variance; seuil = t; }
  }
  total = 0;
  const masque = new Uint8Array(n);
  for (let i = 0; i < n; i++) { masque[i] = (score[i] ?? 0) * 64 > seuil + 1 ? 1 : 0; total += masque[i] ?? 0; }

  // Composantes connexes : on garde celles qui comptent, la plus lourde donnant le ton.
  const etiquette = new Int32Array(n).fill(-1);
  const comps: { poids: number; x0: number; y0: number; x1: number; y1: number }[] = [];
  for (let s = 0; s < n; s++) {
    if (!masque[s] || (etiquette[s] ?? -1) >= 0) continue;
    const id = comps.length;
    const c = { poids: 0, x0: gl, y0: gh, x1: 0, y1: 0 };
    const pile = [s];
    etiquette[s] = id;
    while (pile.length) {
      const i = pile.pop() as number;
      const x = i % gl, y = (i / gl) | 0;
      c.poids += (score[i] ?? 0);
      c.x0 = Math.min(c.x0, x); c.x1 = Math.max(c.x1, x + 1);
      c.y0 = Math.min(c.y0, y); c.y1 = Math.max(c.y1, y + 1);
      for (const j of [x > 0 ? i - 1 : -1, x < gl - 1 ? i + 1 : -1, y > 0 ? i - gl : -1, y < gh - 1 ? i + gl : -1]) {
        if (j >= 0 && masque[j] && (etiquette[j] ?? -1) < 0) { etiquette[j] = id; pile.push(j); }
      }
    }
    comps.push(c);
  }
  const maxPoids = Math.max(0, ...comps.map((c) => c.poids));
  const retenus = comps.filter((c) => c.poids >= maxPoids * 0.18);
  if (!retenus.length || maxPoids < n * 0.015) return CENTRE;

  let x0 = gl, y0 = gh, x1 = 0, y1 = 0;
  for (const c of retenus) { x0 = Math.min(x0, c.x0); y0 = Math.min(y0, c.y0); x1 = Math.max(x1, c.x1); y1 = Math.max(y1, c.y1); }
  // Cheveux, ombres et reflets sont souvent confondus avec le fond : on élargit, surtout en haut.
  const bl = (x1 - x0) / gl, bh = (y1 - y0) / gh;
  let boite: Sujet = {
    x0: Math.max(0, x0 / gl - 0.03 - bl * 0.09), y0: Math.max(0, y0 / gh - 0.02 - bh * 0.14),
    x1: Math.min(1, x1 / gl + 0.03 + bl * 0.09), y1: Math.min(1, y1 / gh + 0.02 + bh * 0.06),
  };
  // Fond encombré : la « zone d'intérêt » couvre presque tout, donc ne dit rien. On se replie sur le centre de masse.
  if ((boite.x1 - boite.x0) * (boite.y1 - boite.y0) > 0.9) {
    let mx = 0, my = 0, m = 0;
    for (let i = 0; i < n; i++) { const w = (score[i] ?? 0) ** 2; mx += w * ((i % gl) + 0.5); my += w * (((i / gl) | 0) + 0.5); m += w; }
    const cx = m ? mx / m / gl : 0.5, cy = m ? my / m / gh : 0.5;
    boite = { x0: Math.max(0, cx - 0.35), y0: Math.max(0, cy - 0.4), x1: Math.min(1, cx + 0.35), y1: Math.min(1, cy + 0.4) };
  }
  return boite;
}

/* ───────────── Transport dans l'URL de la photo ───────────── */

const TAG = /^data:image\/(jpeg|png|webp);nayora=(\d+)\.(\d+)\.(\d+)\.(\d+)\.(\d+)\.(\d+)(?:;grille=[A-Za-z0-9_-]+)?;base64,/;

/** Ajoute dimensions et sujet (en millièmes) au type MIME de l'URL de données. */
export function marquerPhoto(url: string, l: number, h: number, s: Sujet, grille?: string): string {
  const m = /^data:image\/(jpeg|png|webp)(?:;nayora=[\d.]+)?(?:;grille=[A-Za-z0-9_-]+)?;base64,/.exec(url);
  if (!m) return url;
  const k = (v: number) => Math.max(0, Math.min(1000, Math.round(v * 1000)));
  return `data:image/${m[1]};nayora=${l}.${h}.${k(s.x0)}.${k(s.y0)}.${k(s.x1)}.${k(s.y1)}${grille ? `;grille=${grille}` : ""};base64,${url.slice(m[0].length)}`;
}

/** URL sans marque, pour les formats qui l'ignorent (Word, PDF). */
export const sansMarque = (url: string): string => url.replace(/^(data:image\/[a-z]+);nayora=[\d.]+(?:;grille=[A-Za-z0-9_-]+)?;base64,/, "$1;base64,");

/** Dimensions lues dans l'en-tête JPEG (photos non marquées, anciennes créations). */
function dimensionsEntete(url: string): { l: number; h: number } | null {
  const u = sansMarque(url);
  if (!u.startsWith("data:image/jpeg;base64,")) return null;
  const debut = u.slice(23, 23 + 90_000);
  const o = atob(debut.slice(0, debut.length - (debut.length % 4)));
  const c = (i: number) => o.charCodeAt(i);
  for (let i = 2; i + 9 < o.length && c(i) === 0xff; i += 2 + c(i + 2) * 256 + c(i + 3)) {
    if (c(i + 1) >= 0xc0 && c(i + 1) <= 0xc2) return { l: c(i + 7) * 256 + c(i + 8), h: c(i + 5) * 256 + c(i + 6) };
  }
  return null;
}

export function lirePhoto(url: string): PhotoInfo | null {
  const m = TAG.exec(url);
  if (m) {
    const [l, h, a, b, c, d] = [2, 3, 4, 5, 6, 7].map((i) => Number(m[i]));
    if (l && h && a !== undefined && b !== undefined && c !== undefined && d !== undefined && c > a && d > b) {
      return { src: url, l, h, sujet: { x0: a / 1000, y0: b / 1000, x1: c / 1000, y1: d / 1000 } };
    }
  }
  const dim = dimensionsEntete(url);
  return dim && dim.l > 0 && dim.h > 0 ? { src: url, l: dim.l, h: dim.h, sujet: CENTRE } : null;
}

export const photoEnLargeur = (url: string): boolean => {
  const p = lirePhoto(url);
  return p ? p.l > p.h * 1.1 : false;
};

/** Position de l'objet pour `object-fit: cover` en CSS : le sujet reste dans le cadre. */
export function positionObjet(url: string): string {
  const p = lirePhoto(url);
  if (!p) return "50% 50%";
  const cx = (p.sujet.x0 + p.sujet.x1) / 2;
  const cy = (p.sujet.y0 + p.sujet.y1) / 2;
  return `${Math.round(cx * 100)}% ${Math.round(Math.max(0, cy - 0.06) * 100)}%`;
}

/** Proportions du sujet (largeur / hauteur) : un portrait vertical ne mérite pas un cadre en bandeau. */
export function ratioSujet(url: string): number {
  const p = lirePhoto(url);
  if (!p) return 1.4;
  return ((p.sujet.x1 - p.sujet.x0) * p.l) / ((p.sujet.y1 - p.sujet.y0) * p.h);
}

/** Gros plan : le sujet remplit la photo, un plein cadre sous du texte le recouvrirait. */
export function grosPlan(url: string): boolean {
  const p = lirePhoto(url);
  return p ? p.sujet.y1 - p.sujet.y0 >= 0.66 && p.sujet.x1 - p.sujet.x0 >= 0.5 : false;
}

/** Le sujet est-il franchement décentré ? Une carte inclinée le met alors en valeur. */
export function decentree(url: string): boolean {
  const p = lirePhoto(url);
  if (!p) return false;
  return Math.abs((p.sujet.x0 + p.sujet.x1) / 2 - 0.5) > 0.17 || p.sujet.x1 - p.sujet.x0 < 0.38;
}

/* ───────────── Placement dans un cadre ───────────── */

export interface Cadre {
  readonly x: number;
  readonly y: number;
  readonly l: number;
  readonly h: number;
}

export interface OptionsCadrage {
  /** Identifiant unique du filtre de flou dans la page. */
  readonly id: string;
  /** Partie du cadre (fractions) où le sujet doit se tenir : le texte occupe le reste. */
  readonly zone?: { x0: number; y0: number; x1: number; y1: number };
  /** Respiration autour du sujet, en fraction de sa taille. */
  readonly marge?: number;
  /** Agrandissement maximal au-delà du simple remplissage du cadre. */
  readonly zoomMax?: number;
}

export interface Placement {
  readonly x: number;
  readonly y: number;
  readonly l: number;
  readonly h: number;
  readonly fond: boolean;
  readonly echelle: number;
}

/** Calcul pur du placement : testable sans rendre de SVG. */
export function placer(p: PhotoInfo, cadre: { l: number; h: number }, o: Pick<OptionsCadrage, "zone" | "marge" | "zoomMax">): Placement {
  const zone = o.zone ?? { x0: 0, y0: 0, x1: 1, y1: 1 };
  const m = o.marge ?? 0.06;
  const bl = (p.sujet.x1 - p.sujet.x0) * p.l;
  const bh = (p.sujet.y1 - p.sujet.y0) * p.h;
  const cx = ((p.sujet.x0 + p.sujet.x1) / 2) * p.l;
  const cy = ((p.sujet.y0 + p.sujet.y1) / 2) * p.h;
  const zl = (zone.x1 - zone.x0) * cadre.l;
  const zh = (zone.y1 - zone.y0) * cadre.h;
  const zcx = ((zone.x0 + zone.x1) / 2) * cadre.l;
  const zcy = ((zone.y0 + zone.y1) / 2) * cadre.h;

  const remplir = Math.max(cadre.l / p.l, cadre.h / p.h);
  const entier = Math.min(cadre.l / p.l, cadre.h / p.h);
  const juste = Math.min(zl / (bl * (1 + 2 * m)), zh / (bh * (1 + 2 * m)));
  const echelle = juste >= remplir ? Math.min(juste, remplir * (o.zoomMax ?? 1.5)) : Math.max(juste, entier);

  const dl = p.l * echelle;
  const dh = p.h * echelle;
  const centrer = (dim: number, cadreDim: number, c: number, zc: number) => {
    const libre = zc - c * echelle;
    if (dim <= cadreDim) return { pos: (cadreDim - dim) / 2, libre };
    return { pos: Math.min(0, Math.max(cadreDim - dim, libre)), libre };
  };
  const ax = centrer(dl, cadre.l, cx, zcx);
  const ay = centrer(dh, cadre.h, cy, zcy);
  let x = ax.pos, y = ay.pos;

  // Si le recalage sur les bords image rend le sujet invisible, on préfère un vide comblé par le flou à une coupe.
  const visible = (px: number, py: number) => {
    const sx0 = px + p.sujet.x0 * dl, sx1 = px + p.sujet.x1 * dl, sy0 = py + p.sujet.y0 * dh, sy1 = py + p.sujet.y1 * dh;
    return sx0 >= -1 && sy0 >= -1 && sx1 <= cadre.l + 1 && sy1 <= cadre.h + 1;
  };
  if (!visible(x, y)) { x = ax.libre; y = ay.libre; }

  const fond = x > 0.5 || y > 0.5 || x + dl < cadre.l - 0.5 || y + dh < cadre.h - 0.5;
  return { x, y, l: dl, h: dh, fond, echelle };
}

/** SVG imbriqué : la photo est placée sans couper le sujet, auto-découpé à la taille du cadre. */
export function cadrer(photo: string, cadre: Cadre, o: OptionsCadrage): string {
  const p = lirePhoto(photo);
  const r = (v: number) => Math.round(v * 10) / 10;
  if (!p) {
    return `<svg x="${cadre.x}" y="${cadre.y}" width="${cadre.l}" height="${cadre.h}" viewBox="0 0 ${cadre.l} ${cadre.h}"><image href="${photo}" width="${cadre.l}" height="${cadre.h}" preserveAspectRatio="xMidYMid slice"/></svg>`;
  }
  const q = placer(p, cadre, o);
  let fond = "";
  if (q.fond) {
    // Même photo, agrandie et floutée, derrière la photo nette : jamais de bande vide.
    const e = Math.max(cadre.l / p.l, cadre.h / p.h) * 1.25;
    const fl = Math.max(cadre.l, cadre.h) / 26;
    fond = `<defs><filter id="${o.id}" x="-10%" y="-10%" width="120%" height="120%"><feGaussianBlur stdDeviation="${r(fl)}"/></filter></defs><image href="${photo}" x="${r((cadre.l - p.l * e) / 2)}" y="${r((cadre.h - p.h * e) / 2)}" width="${r(p.l * e)}" height="${r(p.h * e)}" preserveAspectRatio="none" filter="url(#${o.id})"/><rect width="${cadre.l}" height="${cadre.h}" fill="#000" opacity=".28"/>`;
  }
  return `<svg x="${cadre.x}" y="${cadre.y}" width="${cadre.l}" height="${cadre.h}" viewBox="0 0 ${cadre.l} ${cadre.h}">${fond}<image href="${photo}" x="${r(q.x)}" y="${r(q.y)}" width="${r(q.l)}" height="${r(q.h)}" preserveAspectRatio="none"/></svg>`;
}
