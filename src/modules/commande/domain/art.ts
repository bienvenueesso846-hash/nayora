/**
 * Illustrations géométriques générées par le code : chaque création, et chaque page, a
 * les siennes (graine + rang). Aucune photo n'est nécessaire pour qu'une page soit belle.
 */
import type { Style } from "./style";

const NB_MOTIFS = 8;

function hasard(graine: number) {
  let e = graine >>> 0;
  return () => {
    e = (e + 0x6d2b79f5) >>> 0;
    let t = Math.imul(e ^ (e >>> 15), e | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const n = (v: number) => Math.round(v * 10) / 10;

/** Éléments SVG (sans balise englobante) d'une illustration de dimensions `l` × `h`. */
export function motif(s: Style, graine: number, rang: number, l: number, h: number): string {
  const [fond, encre, accent] = s.couleurs;
  const r = hasard(Math.imul(graine | 0, 2654435761) ^ Math.imul(rang + 1, 40503));
  const [panneau, c1, c2] = ([[accent, fond, encre], [encre, fond, accent], [fond, accent, encre]][(rang + (graine % 3)) % 3] ?? [accent, fond, encre]) as [string, string, string];
  const type = (rang * 3 + (graine % NB_MOTIFS) + (r() < 0.35 ? 1 : 0)) % NB_MOTIFS;
  let d = `<rect width="${l}" height="${h}" fill="${panneau}"/>`;

  if (type === 0) {
    const cx = l * (0.28 + 0.44 * r());
    d += `<circle cx="${n(cx)}" cy="${n(h * 0.4)}" r="${n(h * 0.24)}" fill="${c2}"/>`;
    for (let k = 0; k < 4; k++) d += `<ellipse cx="${n(l * (0.1 + 0.3 * k + 0.15 * r()))}" cy="${n(h * (0.95 + 0.1 * k))}" rx="${n(l * (0.5 - 0.05 * k))}" ry="${n(h * (0.5 - 0.07 * k))}" fill="${c1}" opacity="${n(0.95 - 0.2 * k)}"/>`;
  } else if (type === 1) {
    const cx = l * (0.4 + 0.2 * r());
    const cy = h * 0.5;
    const R = Math.min(l, h) * 0.46;
    for (let k = 0; k < 64; k++) { const a = (k * Math.PI) / 32; d += `<line x1="${n(cx + R * 0.34 * Math.cos(a))}" y1="${n(cy + R * 0.34 * Math.sin(a))}" x2="${n(cx + R * (0.7 + 0.3 * (k % 2)) * Math.cos(a))}" y2="${n(cy + R * (0.7 + 0.3 * (k % 2)) * Math.sin(a))}" stroke="${c1}" stroke-width="${k % 2 ? 3 : 5}"/>`; }
    d += `<circle cx="${n(cx)}" cy="${n(cy)}" r="${n(R * 0.3)}" fill="${c2}"/><circle cx="${n(cx)}" cy="${n(cy)}" r="${n(R * 0.14)}" fill="${panneau}"/>`;
  } else if (type === 2) {
    const cx = l * 0.5;
    for (let k = 0; k < 6; k++) { const w = l * (0.78 - 0.12 * k); const top = h * (0.12 + 0.07 * k); d += `<path d="M${n(cx - w / 2)} ${h}V${n(top + w / 2)}A${n(w / 2)} ${n(w / 2)} 0 0 1 ${n(cx + w / 2)} ${n(top + w / 2)}V${h}Z" fill="${k % 2 ? c2 : c1}" opacity="${n(0.95 - k * 0.07)}"/>`; }
  } else if (type === 3) {
    const cw = l / 6;
    const ch = h / 4;
    for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
      const x = i * cw; const y = j * ch; const col = r() < 0.5 ? c1 : c2; const q = Math.floor(r() * 5);
      if (q === 0) d += `<circle cx="${n(x + cw / 2)}" cy="${n(y + ch / 2)}" r="${n(Math.min(cw, ch) * 0.42)}" fill="${col}"/>`;
      else if (q === 1) d += `<path d="M${n(x)} ${n(y + ch)}A${n(cw)} ${n(ch)} 0 0 1 ${n(x + cw)} ${n(y)}V${n(y + ch)}Z" fill="${col}"/>`;
      else if (q === 2) d += `<rect x="${n(x + cw * 0.12)}" y="${n(y + ch * 0.12)}" width="${n(cw * 0.76)}" height="${n(ch * 0.76)}" fill="${col}" opacity=".9"/>`;
      else if (q === 3) d += `<path d="M${n(x)} ${n(y)}H${n(x + cw)}L${n(x)} ${n(y + ch)}Z" fill="${col}"/>`;
    }
  } else if (type === 4) {
    d += `<circle cx="${n(l * 0.62)}" cy="${n(h * 0.46)}" r="${n(h * 0.4)}" fill="${c2}"/><rect x="${n(l * (0.25 + 0.1 * r()))}" y="${n(h * 0.06)}" width="${n(l * 0.13)}" height="${n(h * 0.92)}" fill="${c1}"/>`;
    for (let k = 1; k <= 3; k++) d += `<path d="M${n(l * 0.1)} ${n(h * 0.9)}Q${n(l * 0.4)} ${n(h * (0.9 - 0.25 * k))} ${n(l * 0.95)} ${n(h * (0.8 - 0.2 * k))}" fill="none" stroke="${c1}" stroke-width="${6 - k}" opacity="${n(1 - k * 0.2)}"/>`;
    d += `<circle cx="${n(l * 0.2)}" cy="${n(h * 0.25)}" r="${n(h * 0.07)}" fill="${c1}"/>`;
  } else if (type === 5) {
    d += `<circle cx="${n(l * (0.3 + 0.4 * r()))}" cy="${n(h * 0.3)}" r="${n(h * 0.2)}" fill="${c2}"/>`;
    for (let k = 0; k < 12; k++) { const y = h * (0.35 + k * 0.055); let p = `M0 ${n(y)}`; for (let x = 0; x <= l; x += l / 24) p += `L${n(x)} ${n(y + Math.sin(x / (l * 0.07) + k * 0.7) * h * 0.035)}`; d += `<path d="${p}" fill="none" stroke="${k % 3 === 0 ? c2 : c1}" stroke-width="${k % 3 === 0 ? 7 : 4}"/>`; }
  } else if (type === 6) {
    const t = 8;
    const w = l / t;
    for (let j = 0; j < 4; j++) for (let i = 0; i < t; i++) { const x = i * w; const y = j * (h / 4); const col = (i + j) % 2 ? c1 : c2; d += `<path d="M${n(x)} ${n(y + h / 4)}L${n(x + w / 2)} ${n(y)}L${n(x + w)} ${n(y + h / 4)}Z" fill="${col}" opacity="${n(0.55 + 0.45 * r())}"/>`; }
  } else {
    const cx = l / 2;
    const cy = h * 0.92;
    const R = h * 0.82;
    for (let k = 0; k <= 36; k++) { const a = Math.PI + (k * Math.PI) / 36; d += `<line x1="${n(cx + R * 0.25 * Math.cos(a))}" y1="${n(cy + R * 0.25 * Math.sin(a))}" x2="${n(cx + R * Math.cos(a))}" y2="${n(cy + R * Math.sin(a))}" stroke="${c1}" stroke-width="${k % 2 ? 3 : 7}"/>`; }
    d += `<path d="M${n(cx - R * 0.25)} ${n(cy)}A${n(R * 0.25)} ${n(R * 0.25)} 0 0 1 ${n(cx + R * 0.25)} ${n(cy)}Z" fill="${c2}"/>`;
  }
  return d;
}

/** Illustration autonome, à placer dans du HTML. */
export const illustration = (s: Style, graine: number, rang: number, l = 1000, h = 600): string =>
  `<svg class="illu" viewBox="0 0 ${l} ${h}" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${motif(s, graine, rang, l, h)}</svg>`;
