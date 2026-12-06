import { describe, expect, it } from "vitest";
import { cadrer, decentree, lirePhoto, marquerPhoto, placer, positionObjet, sansMarque, trouverSujet } from "@/modules/commande/domain/cadrage";
import { photosSures } from "@/modules/commande/domain/base";

const JPEG = "data:image/jpeg;base64,/9j/4AAQSkZJRgABAQEASABIAAD/2wBD";

describe("marque de photo", () => {
  it("transporte dimensions et sujet dans l'URL, puis les relit", () => {
    const url = marquerPhoto(JPEG, 800, 1000, { x0: 0.1, y0: 0.2, x1: 0.6, y1: 0.9 });
    expect(url.startsWith("data:image/jpeg;nayora=800.1000.100.200.600.900;base64,")).toBe(true);
    expect(lirePhoto(url)).toMatchObject({ l: 800, h: 1000, sujet: { x0: 0.1, y0: 0.2, x1: 0.6, y1: 0.9 } });
    expect(sansMarque(url)).toBe(JPEG);
    expect(photosSures([url, "data:text/html;base64,AAAA", "javascript:alert(1)"])).toEqual([url]);
  });
  it("remarquer une photo remplace l'ancienne marque", () => {
    const a = marquerPhoto(JPEG, 10, 10, { x0: 0, y0: 0, x1: 1, y1: 1 });
    expect(marquerPhoto(a, 20, 20, { x0: 0, y0: 0, x1: 0.5, y1: 0.5 }).match(/nayora=/g)).toHaveLength(1);
  });
  it("repère un sujet décentré", () => {
    expect(decentree(marquerPhoto(JPEG, 1000, 1000, { x0: 0.55, y0: 0.2, x1: 1, y1: 0.9 }))).toBe(true);
    expect(decentree(marquerPhoto(JPEG, 1000, 1000, { x0: 0.15, y0: 0.1, x1: 0.85, y1: 0.9 }))).toBe(false);
    expect(positionObjet(marquerPhoto(JPEG, 1000, 1000, { x0: 0.6, y0: 0.4, x1: 1, y1: 0.8 }))).toBe("80% 54%");
  });
});

describe("cadrage : le sujet n'est jamais coupé", () => {
  const cadres = [
    { l: 1080, h: 1350 }, { l: 480, h: 1350 }, { l: 936, h: 560 }, { l: 780, h: 420 }, { l: 560, h: 600 },
  ];
  it("garde tout le sujet dans le cadre, quelles que soient la photo et la position", () => {
    let essais = 0;
    for (const [pl, ph] of [[1000, 1000], [1800, 1000], [700, 1000], [1000, 600]] as const) {
      for (const x0 of [0, 0.2, 0.45, 0.6]) {
        for (const y0 of [0, 0.15, 0.5]) {
          const sujet = { x0, y0, x1: Math.min(1, x0 + 0.4), y1: Math.min(1, y0 + 0.5) };
          const p = lirePhoto(marquerPhoto(JPEG, pl, ph, sujet));
          if (!p) throw new Error("photo illisible");
          for (const c of cadres) {
            const q = placer(p, c, {});
            expect(p.sujet.x0 * q.l + q.x).toBeGreaterThanOrEqual(-1);
            expect(p.sujet.x1 * q.l + q.x).toBeLessThanOrEqual(c.l + 1);
            expect(p.sujet.y0 * q.h + q.y).toBeGreaterThanOrEqual(-1);
            expect(p.sujet.y1 * q.h + q.y).toBeLessThanOrEqual(c.h + 1);
            essais++;
          }
        }
      }
    }
    expect(essais).toBeGreaterThan(200);
  });
  it("n'ouvre jamais de bande vide : fond flouté quand la photo ne remplit pas le cadre", () => {
    const url = marquerPhoto(JPEG, 1800, 1000, { x0: 0, y0: 0, x1: 0.9, y1: 1 });
    const svg = cadrer(url, { x: 0, y: 0, l: 480, h: 1350 }, { id: "f1" });
    expect(svg).toContain("feGaussianBlur");
    expect(cadrer(url, { x: 0, y: 0, l: 1800, h: 1000 }, { id: "f2" })).not.toContain("feGaussianBlur");
  });
  it("sans marque, retombe sur un recadrage centré classique", () => {
    expect(cadrer("data:image/png;base64,AAAA", { x: 0, y: 0, l: 100, h: 100 }, { id: "f" })).toContain("slice");
  });
});

describe("repérage du sujet", () => {
  const grille = (l: number, h: number, boite: [number, number, number, number]) => {
    const px = new Uint8ClampedArray(l * h * 4);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < l; x++) {
        const dedans = x >= boite[0] && x < boite[2] && y >= boite[1] && y < boite[3];
        const o = (y * l + x) * 4;
        // Fond gris uni ; sujet : teinte chaude et texturée.
        px[o] = dedans ? 200 + ((x * 7 + y * 3) % 40) : 90;
        px[o + 1] = dedans ? 110 + ((x * 5) % 30) : 92;
        px[o + 2] = dedans ? 70 : 95;
        px[o + 3] = 255;
      }
    }
    return px;
  };
  it("trouve un sujet à gauche et ne renvoie pas toute l'image", () => {
    const s = trouverSujet(grille(64, 48, [4, 8, 26, 44]), 64, 48);
    expect(s.x0).toBeLessThan(0.1);
    expect(s.x1).toBeGreaterThan(26 / 64);
    expect(s.x1).toBeLessThan(0.6);
    expect(s.y1).toBeGreaterThan(0.85);
  });
  it("retombe sur le centre quand rien ne ressort", () => {
    const uni = new Uint8ClampedArray(32 * 32 * 4).fill(120);
    const s = trouverSujet(uni, 32, 32);
    expect(s.x1 - s.x0).toBeGreaterThan(0.5);
  });
});
