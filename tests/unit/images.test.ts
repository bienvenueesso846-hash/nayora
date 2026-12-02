import { describe, expect, it } from "vitest";
import { BlurhashError, averageColor, encodeBlurhash } from "@/lib/images/blurhash";
import { planRenditions, renditionKey } from "@/lib/images/renditions";

const ALPHABET = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz#$%*+,-.:;=?@[]^_{|}~";

function solid(width: number, height: number, rgb: [number, number, number]) {
  const data = new Uint8Array(width * height * 3);
  for (let i = 0; i < width * height; i += 1) {
    data[i * 3] = rgb[0];
    data[i * 3 + 1] = rgb[1];
    data[i * 3 + 2] = rgb[2];
  }
  return { width, height, data };
}

/** Décode la composante continue (4 caractères), comme le fait un lecteur. */
function decodeDc(hash: string): { r: number; g: number; b: number } {
  let value = 0;
  for (const char of hash.slice(2, 6)) {
    value = value * 83 + ALPHABET.indexOf(char);
  }
  return { r: value & 255, g: (value >> 8) & 255, b: (value >> 16) & 255 };
}

describe("encodeBlurhash", () => {
  it("produit 28 caractères avec le drapeau 4×3 attendu", () => {
    const hash = encodeBlurhash(solid(16, 16, [200, 100, 50]));
    expect(hash).toHaveLength(28);
    // sizeFlag = (4-1) + (3-1)*9 = 21 → 21ᵉ caractère de l'alphabet.
    expect(hash[0]).toBe(ALPHABET[21]);
  });

  it("encode la couleur moyenne dans la composante continue", () => {
    const hash = encodeBlurhash(solid(16, 16, [255, 0, 0]), 4, 3);
    const dc = decodeDc(hash);
    expect(dc.r).toBeGreaterThan(250);
    expect(dc.g).toBeLessThan(3);
    expect(dc.b).toBeLessThan(3);
  });

  it("reste stable sur une image unie : aucune fréquence alternative", () => {
    const hash = encodeBlurhash(solid(16, 16, [128, 128, 128]), 4, 3);
    // L'encodage biaise chaque canal de +9 : une composante nulle vaut 9, et
    // 9 + 9·19 + 9·361 = 3429, soit « fQ » en base 83.
    expect(hash.slice(6)).toBe("fQ".repeat(11));
  });

  it("refuse un buffer incohérent avec les dimensions", () => {
    expect(() => encodeBlurhash({ width: 10, height: 10, data: new Uint8Array(10) })).toThrow(
      BlurhashError,
    );
  });

  it("refuse des composantes hors bornes", () => {
    expect(() => encodeBlurhash(solid(4, 4, [0, 0, 0]), 0, 3)).toThrow(BlurhashError);
    expect(() => encodeBlurhash(solid(4, 4, [0, 0, 0]), 4, 12)).toThrow(BlurhashError);
  });
});

describe("averageColor", () => {
  it("renvoie la couleur d'une image unie en hexadécimal", () => {
    expect(averageColor(solid(4, 4, [12, 34, 56]))).toBe("#0C2238");
  });
});

describe("planRenditions", () => {
  it("produit trois tailles pour une grande image", () => {
    const plan = planRenditions(3000, 2000);
    expect(plan.map((r) => r.width)).toEqual([320, 1280, 2400]);
    expect(plan[0]?.height).toBe(213);
  });

  it("ne dépasse jamais la largeur de l'original", () => {
    const plan = planRenditions(400, 300);
    expect(plan.map((r) => r.width)).toEqual([320, 400]);
  });

  it("déduplique les largeurs identiques", () => {
    const plan = planRenditions(320, 200);
    expect(plan).toHaveLength(1);
    expect(plan[0]?.width).toBe(320);
  });

  it("garantit une hauteur d'au moins un pixel sur un panorama", () => {
    const plan = planRenditions(4000, 40);
    expect(plan.every((r) => r.height >= 1)).toBe(true);
  });

  it("renvoie un plan vide sur des dimensions invalides", () => {
    expect(planRenditions(0, 100)).toEqual([]);
    expect(planRenditions(Number.NaN, 100)).toEqual([]);
  });
});

describe("renditionKey", () => {
  it("insère le suffixe avant l'extension", () => {
    expect(renditionKey("orgs/a/projects/b/logo.webp", "thumb")).toBe(
      "orgs/a/projects/b/logo-thumb.webp",
    );
  });

  it("gère une clé sans extension", () => {
    expect(renditionKey("orgs/a/sans-extension", "full")).toBe("orgs/a/sans-extension-full.webp");
  });
});
