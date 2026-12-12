/** modèle de document à objets + rendu SVG déterministe. */

export interface Box { x: number; y: number; w: number; h: number }
export interface Font { family: string; size: number; weight: number; fill: string; anchor?: "start" | "middle" | "end"; tracking?: number; italic?: boolean; caps?: boolean }
export type Role = "hero" | "title" | "price" | "cta" | "label" | "brand" | "body" | "decor" | "panel" | "scrim" | "leader" | "ghost";

interface Base { id: string; role: Role; rot?: number; opacity?: number; locked?: boolean }
export interface ImageObj extends Base { kind: "image"; asset: string; box: Box; view: { x: number; y: number; w: number; h: number }; backdrop?: "blur"; radius?: number; shadow?: boolean }
export interface TextObj extends Base { kind: "text"; container?: string; box: Box; lines: string[]; font: Font; lineHeight: number; bind?: string; stroke?: string }
export interface ShapeObj extends Base { kind: "shape"; soft?: boolean; shape: "rect" | "circle" | "star"; box: Box; fill: string; stroke?: string; strokeW?: number; radius?: number; shadow?: boolean }
export interface LineObj extends Base { kind: "line"; x1: number; y1: number; x2: number; y2: number; stroke: string; w: number; dot?: boolean }
export type Obj = ImageObj | TextObj | ShapeObj | LineObj;
export interface Layer { id: string; name: string; visible: boolean; locked: boolean; objects: Obj[] }
export interface Gradient { id: string; from: string; to: string; fromOpacity: number; toOpacity: number }
export interface Doc {
  schema: "nayora.doc/1";
  id: string;
  canvas: { w: number; h: number; unit: "px"; bg: string };
  engine: { composer: string; renderer: string };
  palette: Record<string, string>;
  assets: Record<string, { kind: "image"; ref: string; w: number; h: number; sha: string; subject: { x0: number; y0: number; x1: number; y1: number } }>;
  gradients: Gradient[];
  layers: Layer[];
  meta: { direction: { id: string; nom: string; justification: string[]; partPhoto: [number, number] }; brief: string; /** Atouts du brief qui n'ont pas trouvé de place : jamais perdus en silence. */ omises?: string[]; /** La photo, trop étroite pour le cadre, a resserré celui-ci (aucun fond flou). */ ajustee?: boolean };
  history: { rev: number; auteur: "moteur" | "client"; action: string }[];
}

const n = (v: number) => (Math.round(v * 100) / 100).toString();
const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

export function rendre(d: Doc, photos: Record<string, string>): string {
  const defs = d.gradients.map((g) => `<linearGradient id="${g.id}" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${g.from}" stop-opacity="${g.fromOpacity}"/><stop offset="1" stop-color="${g.to}" stop-opacity="${g.toOpacity}"/></linearGradient>`).join("");
  const fl = `<filter id="ombre" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="18" stdDeviation="20" flood-color="#000" flood-opacity=".45"/></filter><filter id="flou"><feGaussianBlur stdDeviation="30"/></filter>`;
  const out: string[] = [];
  for (const L of d.layers) {
    if (!L.visible) continue;
    out.push(`<g id="${L.id}" data-layer="${esc(L.name)}">`);
    for (const o of L.objects) {
      const tr = o.kind !== "line" && o.rot ? ` transform="rotate(${n(o.rot)} ${n(o.box.x + o.box.w / 2)} ${n(o.box.y + o.box.h / 2)})"` : "";
      const op = o.opacity !== undefined && o.opacity !== 1 ? ` opacity="${n(o.opacity)}"` : "";
      if (o.kind === "image") {
        const a = d.assets[o.asset]!, src = photos[o.asset]!;
        const sw = a.w / o.view.w, sh = a.h / o.view.h; // échelle px source → boîte
        const iw = a.w * (o.box.w / (o.view.w * a.w)), ih = a.h * (o.box.h / (o.view.h * a.h));
        void sw; void sh;
        const ix = -o.view.x * iw, iy = -o.view.y * ih;
        const id = `clip-${o.id}`;
        const bd = o.backdrop ? `<image href="${src}" x="${n(-o.box.w * 0.15)}" y="${n(-o.box.h * 0.15)}" width="${n(o.box.w * 1.3)}" height="${n(o.box.h * 1.3)}" preserveAspectRatio="xMidYMid slice" filter="url(#flou)"/><rect width="${n(o.box.w)}" height="${n(o.box.h)}" fill="#000" opacity=".3"/>` : "";
        out.push(`<g data-id="${o.id}" data-role="${o.role}"${tr}${op}${o.shadow ? ' filter="url(#ombre)"' : ""}><clipPath id="${id}"><rect x="0" y="0" width="${n(o.box.w)}" height="${n(o.box.h)}" rx="${o.radius ?? 0}"/></clipPath><g clip-path="url(#${id})" transform="translate(${n(o.box.x)} ${n(o.box.y)})">${bd}<image href="${src}" x="${n(ix)}" y="${n(iy)}" width="${n(iw)}" height="${n(ih)}" preserveAspectRatio="none"/></g></g>`);
      } else if (o.kind === "shape") {
        const sh = o.shadow ? ' filter="url(#ombre)"' : o.soft ? ' filter="url(#flou)"' : "";
        const st = o.stroke ? ` stroke="${o.stroke}" stroke-width="${o.strokeW ?? 2}"` : "";
        if (o.shape === "circle") out.push(`<ellipse data-id="${o.id}" data-role="${o.role}" cx="${n(o.box.x + o.box.w / 2)}" cy="${n(o.box.y + o.box.h / 2)}" rx="${n(o.box.w / 2)}" ry="${n(o.box.h / 2)}" fill="${o.fill}"${st}${tr}${op}${sh}/>`);
        else if (o.shape === "star") {
          const cx = o.box.x + o.box.w / 2, cy = o.box.y + o.box.h / 2, R = o.box.w / 2, r = R * 0.86, pts: string[] = [];
          for (let i = 0; i < 32; i++) { const a = (Math.PI * 2 * i) / 32, rr = i % 2 ? r : R; pts.push(`${n(cx + rr * Math.sin(a))},${n(cy - rr * Math.cos(a))}`); }
          out.push(`<polygon data-id="${o.id}" data-role="${o.role}" points="${pts.join(" ")}" fill="${o.fill}"${st}${tr}${op}${sh}/>`);
        } else out.push(`<rect data-id="${o.id}" data-role="${o.role}" x="${n(o.box.x)}" y="${n(o.box.y)}" width="${n(o.box.w)}" height="${n(o.box.h)}" rx="${o.radius ?? 0}" fill="${o.fill}"${st}${tr}${op}${sh}/>`);
      } else if (o.kind === "line") {
        out.push(`<g data-id="${o.id}" data-role="${o.role}"><line x1="${n(o.x1)}" y1="${n(o.y1)}" x2="${n(o.x2)}" y2="${n(o.y2)}" stroke="${o.stroke}" stroke-width="${o.w}"/>${o.dot ? `<circle cx="${n(o.x2)}" cy="${n(o.y2)}" r="${o.w * 2.6}" fill="${o.stroke}"/>` : ""}</g>`);
      } else {
        const f = o.font, ax = f.anchor ?? "start";
        const x = ax === "middle" ? o.box.x + o.box.w / 2 : ax === "end" ? o.box.x + o.box.w : o.box.x;
        const t = o.lines.map((ln, i) => `<tspan x="${n(x)}" y="${n(o.box.y + f.size * 0.82 + i * f.size * o.lineHeight)}">${esc(f.caps ? ln.toUpperCase() : ln)}</tspan>`).join("");
        out.push(`<text data-id="${o.id}" data-role="${o.role}" font-family="${f.family}" font-size="${n(f.size)}" font-weight="${f.weight}" fill="${f.fill}" text-anchor="${ax}"${f.italic ? ' font-style="italic"' : ""}${f.tracking ? ` letter-spacing="${f.tracking}"` : ""}${o.stroke ? ` stroke="${o.stroke}" stroke-width="3" paint-order="stroke"` : ""}${tr}${op}>${t}</text>`);
      }
    }
    out.push("</g>");
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${d.canvas.w}" height="${d.canvas.h}" viewBox="0 0 ${d.canvas.w} ${d.canvas.h}"><defs>${defs}${fl}</defs><rect width="${d.canvas.w}" height="${d.canvas.h}" fill="${d.canvas.bg}"/>${out.join("")}</svg>`;
}

/** Empreinte du rendu : un même document et les mêmes ressources donnent la même empreinte. */
export const empreinte = (svg: string): string => {
  // Deux FNV-1a de 32 bits (graines différentes) : pur JS, identique dans le navigateur et sur le serveur.
  let a = 0x811c9dc5, b = 0x9e3779b1;
  for (let i = 0; i < svg.length; i++) {
    const c = svg.charCodeAt(i);
    a = Math.imul(a ^ c, 0x01000193) >>> 0;
    b = Math.imul(b ^ c, 0x85ebca6b) >>> 0;
  }
  return a.toString(16).padStart(8, "0") + b.toString(16).padStart(8, "0");
};
