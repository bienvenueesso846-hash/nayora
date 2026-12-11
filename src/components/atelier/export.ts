/** Export côté navigateur : polices incorporées (sinon le PNG diffère de l'aperçu), puis PNG ou fichier. */
const CSS_POLICES =
  "https://fonts.googleapis.com/css2?family=Anton&family=Archivo+Black&family=Cardo:ital,wght@0,400;0,700;1,400&family=DM+Sans:wght@400;500;600;700;800;900&display=swap";

let cache: Promise<string> | null = null;

async function enBase64(buf: ArrayBuffer): Promise<string> {
  const o = new Uint8Array(buf);
  let bin = "";
  for (let i = 0; i < o.length; i += 0x8000) bin += String.fromCharCode(...o.subarray(i, i + 0x8000));
  return btoa(bin);
}

/** CSS @font-face avec les fichiers de polices en data URI. Rejette si le réseau échoue. */
export function cssPolices(): Promise<string> {
  cache ??= (async () => {
    const css = await (await fetch(CSS_POLICES)).text();
    const urls = Array.from(new Set(Array.from(css.matchAll(/url\((https:[^)]+)\)/g), (m) => m[1] ?? "")));
    let sortie = css;
    for (const u of urls) {
      if (!u) continue;
      const r = await fetch(u);
      if (!r.ok) throw new Error("police indisponible");
      sortie = sortie.split(u).join(`data:font/woff2;base64,${await enBase64(await r.arrayBuffer())}`);
    }
    return sortie;
  })().catch((e) => {
    cache = null;
    throw e;
  });
  return cache;
}

export async function svgAvecPolices(svg: string): Promise<string> {
  const css = await cssPolices();
  const fin = svg.indexOf(">");
  return fin < 0 ? svg : `${svg.slice(0, fin + 1)}<defs><style>${css}</style></defs>${svg.slice(fin + 1)}`;
}

export const urlSvg = (svg: string): string => `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;

export async function svgVersPng(svg: string, l: number, h: number): Promise<Blob> {
  const img = new Image();
  img.src = urlSvg(svg);
  await img.decode();
  const c = document.createElement("canvas");
  c.width = l;
  c.height = h;
  const ctx = c.getContext("2d");
  if (!ctx) throw new Error("canvas indisponible");
  ctx.drawImage(img, 0, 0, l, h);
  return await new Promise<Blob>((ok, ko) => c.toBlob((b) => (b ? ok(b) : ko(new Error("export PNG impossible"))), "image/png"));
}

export function telecharger(contenu: Blob | string, nom: string, type = "application/octet-stream"): void {
  const blob = typeof contenu === "string" ? new Blob([contenu], { type }) : contenu;
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = nom;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

export interface PhotoChargee {
  /** JPEG réduit (1600 px max) intégré aux rendus. L'original n'est jamais envoyé nulle part. */
  url: string;
  grille: { w: number; h: number; iw: number; ih: number; rgba: number[] };
}

export async function chargerPhoto(f: File): Promise<PhotoChargee> {
  if (!/^image\/(jpeg|png|webp)$/.test(f.type)) throw new Error("Format non pris en charge : JPEG, PNG ou WebP.");
  if (f.size > 25 * 1024 * 1024) throw new Error("Photo trop lourde (25 Mo maximum).");
  const bmp = await createImageBitmap(f, { imageOrientation: "from-image" });
  const iw = bmp.width, ih = bmp.height;
  if (iw < 400 || ih < 400) throw new Error("Photo trop petite : 400 px minimum de chaque côté.");
  const dessiner = (maxCote: number) => {
    const k = Math.min(1, maxCote / Math.max(iw, ih));
    const c = document.createElement("canvas");
    c.width = Math.max(1, Math.round(iw * k));
    c.height = Math.max(1, Math.round(ih * k));
    const ctx = c.getContext("2d", { willReadFrequently: true });
    if (!ctx) throw new Error("canvas indisponible");
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    return { c, ctx };
  };
  const grand = dessiner(1600);
  const petit = dessiner(128);
  const px = petit.ctx.getImageData(0, 0, petit.c.width, petit.c.height).data;
  bmp.close();
  return { url: grand.c.toDataURL("image/jpeg", 0.88), grille: { w: petit.c.width, h: petit.c.height, iw, ih, rgba: Array.from(px) } };
}
