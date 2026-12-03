import { describe, expect, it } from "vitest";
import {
  DEFAULT_PALETTE,
  composeContact,
  composeCover,
  composeEditorial,
  composeGallery,
  composeMetrics,
  estimateTextLayout,
  typeScale,
} from "@/modules/project/domain/page-composition";
import { blueprintFor, paletteFromBrand } from "@/config/layouts";
import { DEFAULT_BRAND } from "@/modules/brand/domain/brand-tokens";

const A4 = { widthPx: 2480, heightPx: 3508 };
const A5 = { widthPx: 1748, heightPx: 2480 };

const identity = {
  title: "Rapport d'activité 2026",
  kicker: "Magazine",
  brand: "Maison Truffaut",
  lead: "Une sélection resserrée.",
  pageNumber: 1,
};

type Box = { left: number; top: number; width: number; height: number; fontSize?: number; type: string };

function boxes(objects: unknown[]): Box[] {
  return objects as Box[];
}

function withinPage(objects: unknown[], page: { widthPx: number; heightPx: number }, tolerance = 2) {
  return boxes(objects).every(
    (box) =>
      box.left >= -tolerance &&
      box.top >= -tolerance &&
      box.left + box.width <= page.widthPx + tolerance &&
      box.top + (box.height ?? 0) <= page.heightPx + tolerance,
  );
}

describe("typeScale", () => {
  it("respecte la hiérarchie display > title > lead > body > caption", () => {
    const scale = typeScale(A4.widthPx);
    expect(scale.display).toBeGreaterThan(scale.title);
    expect(scale.title).toBeGreaterThan(scale.lead);
    expect(scale.lead).toBeGreaterThan(scale.body);
    expect(scale.body).toBeGreaterThan(scale.caption);
  });

  it("conserve une marge plancher sur les petits formats", () => {
    expect(typeScale(A5.widthPx).margin).toBeGreaterThanOrEqual(96);
  });
});

describe("composeCover", () => {
  const objects = composeCover(identity, A4);

  it("pose un sur-titre, un titre, un filet et le folio", () => {
    expect(objects.length).toBeGreaterThanOrEqual(6);
  });

  it("donne au titre la taille display", () => {
    const title = boxes(objects).find((box) => box.type === "textbox" && box.fontSize === typeScale(A4.widthPx).display);
    expect(title).toBeDefined();
  });

  it("reste dans les limites de la page", () => {
    expect(withinPage(objects, A4)).toBe(true);
  });

  it("laisse respirer le bas de page : le titre ne descend pas sous 70 %", () => {
    const title = boxes(objects).find((box) => box.fontSize === typeScale(A4.widthPx).display);
    expect((title?.top ?? 0) / A4.heightPx).toBeLessThan(0.7);
  });
});

describe("composeEditorial", () => {
  const objects = composeEditorial(identity, A4, {
    heading: "Ce que ce document raconte",
    paragraphs: ["Premier paragraphe.", "Second paragraphe."],
  });

  it("empile les paragraphes sans chevauchement", () => {
    const texts = boxes(objects).filter((box) => box.type === "textbox");
    const tops = texts.map((box) => box.top);
    const sorted = [...tops].sort((a, b) => a - b);
    expect(tops).toEqual(sorted);
    expect(new Set(tops).size).toBe(tops.length);
  });

  it("limite la colonne de lecture à 62 % de la largeur utile", () => {
    const body = boxes(objects).filter((box) => box.type === "textbox").at(-1);
    const contentWidth = A4.widthPx - typeScale(A4.widthPx).margin * 2;
    expect(body?.width ?? 0).toBeLessThanOrEqual(contentWidth * 0.63);
  });

  it("reste dans les limites de la page", () => {
    expect(withinPage(objects, A4)).toBe(true);
  });
});

describe("composeMetrics", () => {
  const objects = composeMetrics(identity, A4, [
    { label: "CA", value: "4,2 M€", delta: "+18 %" },
    { label: "Marge", value: "47 %" },
    { label: "Export", value: "12 %" },
  ]);

  it("trace deux filets verticaux pour trois colonnes", () => {
    const verticalRules = boxes(objects).filter((box) => box.type === "rect" && box.width <= 3);
    expect(verticalRules).toHaveLength(2);
  });

  it("place chaque valeur au-dessus de son libellé", () => {
    const values = boxes(objects).filter((box) => box.type === "textbox" && /M€|47 %|12 %/.test(String((box as unknown as { text?: string }).text ?? "")));
    expect(values).toHaveLength(3);
  });

  it("reste dans les limites de la page", () => {
    expect(withinPage(objects, A4)).toBe(true);
  });
});

describe("composeGallery", () => {
  it("produit exactement le nombre de cadres demandé", () => {
    const objects = composeGallery(identity, A4, { heading: "Sélection", slots: 5 });
    const frames = boxes(objects).filter((box) => box.type === "rect" && box.width > 100);
    expect(frames).toHaveLength(5);
  });

  it("ne fait pas chevaucher deux cadres", () => {
    const objects = composeGallery(identity, A4, { heading: "Sélection", slots: 4 });
    const frames = boxes(objects).filter((box) => box.type === "rect" && box.width > 100);
    for (let i = 0; i < frames.length; i += 1) {
      for (let j = i + 1; j < frames.length; j += 1) {
        const a = frames[i] as Box;
        const b = frames[j] as Box;
        const overlap =
          a.left < b.left + b.width && b.left < a.left + a.width && a.top < b.top + b.height && b.top < a.top + a.height;
        expect(overlap).toBe(false);
      }
    }
  });

  it("reste dans les limites de la page", () => {
    expect(withinPage(composeGallery(identity, A4, { heading: "Sélection", slots: 6 }), A4)).toBe(true);
  });
});

describe("composeContact", () => {
  it("aligne les coordonnées sous le titre", () => {
    const objects = composeContact(identity, A4, { lines: ["Écrire", "contact@nayora.app", "nayora.app"] });
    const texts = boxes(objects).filter((box) => box.type === "textbox");
    expect(texts.length).toBeGreaterThanOrEqual(4);
    expect(withinPage(objects, A4)).toBe(true);
  });
});

describe("blueprintFor", () => {
  const input = { title: "Rapport 2026", geometry: A4, brandName: "Maison Truffaut", pagination: true };

  it("compose une édition complète pour un magazine, couverture en tête", () => {
    const pages = blueprintFor("MAGAZINE", input);
    // Le magazine n'est plus une suite de gabarits : c'est un numéro paginé.
    expect(pages.length).toBeGreaterThanOrEqual(10);
    expect(pages[0]?.role).toBe("COVER");
    expect(pages.at(-1)?.role).toBe("BACK_COVER");
  });

  it("produit un recto-verso pour un flyer", () => {
    expect(blueprintFor("FLYER", input)).toHaveLength(2);
  });

  it("ne laisse aucune page vide, quel que soit le type", () => {
    for (const type of ["MAGAZINE", "FLYER", "BROCHURE", "CATALOG", "MENU", "REPORT", "PRESENTATION"] as const) {
      const pages = blueprintFor(type, input);
      expect(pages.every((page) => page.objects.length >= 4)).toBe(true);
    }
  });

  it("applique la palette fournie", () => {
    const pages = blueprintFor("MAGAZINE", input, {
      ink: "#101010",
      paper: "#FFFFFF",
      accent: "#AA0000",
      muted: "#777777",
    });
    // La couverture d'un magazine est imprimée en encre pleine : le fond est
    // l'encre de la charte, le texte passe en clair. L'intérieur reste sur papier.
    expect(pages[0]?.backgroundColor).toBe("#101010");
    expect(pages[2]?.backgroundColor).toBe("#FFFFFF");
    expect(JSON.stringify(pages)).toContain("#AA0000");
  });
});

describe("paletteFromBrand", () => {
  it("donne l'encre à la couleur la plus sombre et l'accent à la plus saturée", () => {
    const palette = paletteFromBrand(DEFAULT_BRAND);
    expect(palette.ink).toBe("#0C0E13");
    expect(palette.accent).toBe("#C6A15B");
    expect(palette.ink).not.toBe(palette.accent);
  });

  it("refuse une charte claire pour l'encre : on ne compose pas un titre illisible", () => {
    const pale = { ...DEFAULT_BRAND, palette: ["#F5F1E8", "#EFE7D8", "#D9C7A3"] };
    expect(paletteFromBrand(pale).ink).toBe(DEFAULT_PALETTE.ink);
  });

  it("retombe sur la palette par défaut sans brand kit", () => {
    expect(paletteFromBrand(undefined)).toEqual(DEFAULT_PALETTE);
  });
});

/**
 * Régression : un titre long fait passer la couverture sur trois lignes.
 * Les premiers gabarits plaçaient le chapô à un décalage fixe (1,6 × display)
 * et le texte se posait sur la dernière ligne du titre. Le contrôle mesure donc
 * chaque boîte de texte avec son interligne réel.
 */
describe("densité du texte — aucun bloc ne se superpose", () => {
  const longTitle = "Maison Truffaut — Le Magazine, Édition 01";

  type TextBox = {
    type: string;
    text?: string;
    left: number;
    top: number;
    width: number;
    fontSize?: number;
    lineHeight?: number;
    fontFamily?: string;
    charSpacing?: number;
  };

  function rects(objects: unknown[]) {
    return (objects as TextBox[])
      .filter((object) => object.type === "textbox" && typeof object.text === "string")
      .map((object) => {
        const layout = estimateTextLayout({
          text: object.text ?? "",
          fontSize: object.fontSize ?? 16,
          width: object.width,
          ...(object.fontFamily ? { fontFamily: object.fontFamily } : {}),
          ...(object.lineHeight ? { lineHeight: object.lineHeight } : {}),
          ...(object.charSpacing ? { charSpacing: object.charSpacing } : {}),
        });
        return { x1: object.left, y1: object.top, x2: object.left + object.width, y2: object.top + layout.height };
      });
  }

  function collisions(objects: unknown[]) {
    const items = rects(objects);
    const hits: string[] = [];
    for (let i = 0; i < items.length; i += 1) {
      for (let j = i + 1; j < items.length; j += 1) {
        const a = items[i];
        const b = items[j];
        if (a && b && a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2) {
          hits.push(`${i}/${j}`);
        }
      }
    }
    return hits;
  }

  const long = { ...identity, title: longTitle };

  it("couverture : le chapô ne recouvre pas un titre de trois lignes", () => {
    expect(collisions(composeCover(long, A4))).toEqual([]);
  });

  it("contact : les coordonnées descendent sous le titre mesuré", () => {
    expect(
      collisions(composeContact(long, A4, { lines: ["Parlons de votre document.", "contact@nayora.app", "nayora.app"] })),
    ).toEqual([]);
  });

  it("éditorial : deux paragraphes longs ne se chevauchent pas", () => {
    const paragraph = "Un document se juge d'abord à ce qu'il laisse respirer. ".repeat(5);
    expect(collisions(composeEditorial(long, A4, { heading: "Ce que ce document raconte", paragraphs: [paragraph, paragraph] }))).toEqual([]);
  });

  it("indicateurs : libellé et écart restent sous la valeur", () => {
    expect(
      collisions(
        composeMetrics(long, A4, [
          { label: "Chiffre d'affaires", value: "4,2 M€", delta: "+18 %" },
          { label: "Marge brute", value: "47 %", delta: "+3 pts" },
          { label: "Export", value: "12 %", delta: "+34 %" },
        ]),
      ),
    ).toEqual([]);
  });

  it("aucune page du magazine ne déborde du format A4", () => {
    const pages = blueprintFor(
      "MAGAZINE",
      { title: longTitle, geometry: A4, brandName: "Maison Truffaut", pagination: true },
      DEFAULT_PALETTE,
    );
    for (const page of pages) {
      for (const item of rects(page.objects)) {
        expect(item.x2).toBeLessThanOrEqual(A4.widthPx);
        expect(item.y2).toBeLessThanOrEqual(A4.heightPx);
      }
    }
  });
});
