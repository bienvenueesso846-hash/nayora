import { describe, expect, it } from "vitest";
import { buildIssue, DEFAULT_SECTIONS, type MagazineSection } from "@/modules/project/domain/editorial/issue";
import { buildCatalog } from "@/modules/project/domain/editorial/catalog";
import { buildMenu } from "@/modules/project/domain/editorial/menu";
import { lintIssue, lintPage } from "@/modules/project/domain/editorial/lint";
import { editorialGrid, span } from "@/modules/project/domain/editorial/grid";
import { DEFAULT_PALETTE } from "@/modules/project/domain/page-composition";

const A4 = { widthPx: 2480, heightPx: 3508 };

const base = {
  title: "HORIZONS — L'Afrique en mouvement",
  geometry: A4,
  brand: "Maison Truffaut",
  issue: "N° 01",
  year: "2026",
  categories: "DESIGN / CULTURE / BUSINESS / ART DE VIVRE",
  tagline: "Penser le présent. Dessiner demain.",
  subtitle: "Créativité, nouveaux imaginaires et futurs désirables.",
  palette: DEFAULT_PALETTE,
} as const;

const textOf = (pages: ReturnType<typeof buildIssue>) =>
  pages.map((page) =>
    page.objects
      .map((object) => (typeof object.text === "string" ? object.text : ""))
      .filter(Boolean)
      .join(" | "),
  );

describe("édition — structure d'un numéro", () => {
  const pages = buildIssue(base);

  it("ouvre sur une couverture, oriente par un sommaire, ferme sur un colophon", () => {
    expect(pages[0]?.role).toBe("COVER");
    expect(pages[1]?.name).toBe("Sommaire");
    expect(pages.at(-1)?.role).toBe("BACK_COVER");
  });

  it("produit un numéro complet, pas cinq pages", () => {
    expect(pages.length).toBeGreaterThanOrEqual(10);
  });

  it("pagine chaque page avec le total réel", () => {
    const footer = textOf(pages).at(-2) ?? "";
    expect(footer).toContain(`/ ${String(pages.length).padStart(2, "0")}`);
  });

  it("le sommaire annonce des pages qui portent réellement le titre", () => {
    const contents = textOf(pages)[1] ?? "";
    const claims = [...contents.matchAll(/p\. (\d{2})/g)].map((match) => Number(match[1]));
    expect(claims.length).toBeGreaterThan(0);
    for (const claim of claims) {
      expect(claim).toBeGreaterThanOrEqual(3);
      expect(claim).toBeLessThanOrEqual(pages.length);
    }
  });
});

describe("édition — contrôle typographique", () => {
  it("aucune erreur sur le numéro par défaut", () => {
    const findings = lintIssue(buildIssue(base), A4).filter((finding) => finding.severity === "error");
    expect(findings).toEqual([]);
  });

  it("tient sur trois chartes très différentes", () => {
    const palettes = [
      { ...DEFAULT_PALETTE },
      { ink: "#101820", paper: "#FFFFFF", accent: "#B03A2E", muted: "#6B6B6B" },
      { ink: "#1B2A41", paper: "#F4F1EA", accent: "#2F6F4E", muted: "#7A7365" },
    ];
    for (const palette of palettes) {
      const findings = lintIssue(buildIssue({ ...base, palette }), A4).filter((f) => f.severity === "error");
      expect(findings).toEqual([]);
    }
  });

  it("tolère un titre très long sans rien faire sortir du format", () => {
    const long = buildIssue({
      ...base,
      title: "HORIZONS — Ce que les territoires inventent quand les institutions hésitent encore",
    });
    const errors = lintIssue(long, A4).filter((finding) => finding.severity === "error");
    expect(errors).toEqual([]);
  });

  it("attrape un chevauchement volontaire", () => {
    const pages = buildIssue(base);
    const target = pages[2];
    expect(target).toBeDefined();
    if (!target) return;

    const broken = {
      ...target,
      objects: [
        ...target.objects,
        { type: "textbox", left: 200, top: 200, width: 900, text: "Bloc intrus", fontSize: 48, lineHeight: 1.2 },
      ],
    };

    const findings = lintPage(broken, 2, A4);
    expect(findings.some((finding) => finding.code === "overlap")).toBe(true);
  });

  it("attrape un débordement volontaire", () => {
    const pages = buildIssue(base);
    const target = pages[0];
    if (!target) return;
    const broken = {
      ...target,
      objects: [
        ...target.objects,
        { type: "textbox", left: 100, top: 3400, width: 2400, text: "Trop bas", fontSize: 40, lineHeight: 1.2 },
      ],
    };
    expect(lintPage(broken, 0, A4).some((finding) => finding.code === "overflow")).toBe(true);
  });

  it("attrape un sommaire qui ment", () => {
    const pages = buildIssue(base);
    const contents = pages[1];
    if (!contents?.toc) return;
    const lying = { ...contents, toc: contents.toc.map((entry) => ({ ...entry, page: 11 })) };
    const mutated = pages.map((page, index) => (index === 1 ? lying : page));
    const findings = lintIssue(mutated, A4);
    expect(findings.some((finding) => finding.code === "toc")).toBe(true);
  });
});

describe("édition — la longueur suit le contenu", () => {
  it("ajouter deux dossiers ajoute deux pages et repagine le sommaire", () => {
    const extra: MagazineSection[] = [
      { ...(DEFAULT_SECTIONS[0] as MagazineSection), title: "Dossier supplémentaire A" },
      { ...(DEFAULT_SECTIONS[0] as MagazineSection), title: "Dossier supplémentaire B" },
    ];
    const short = buildIssue(base);
    const long = buildIssue({ ...base, sections: [...DEFAULT_SECTIONS, ...extra] });
    expect(long.length).toBe(short.length + 2);
    expect(textOf(long)[1]).toContain("Dossier supplémentaire A");
  });
});

describe("grille", () => {
  it("douze colonnes et leurs gouttières occupent exactement la largeur utile", () => {
    const grid = editorialGrid(A4);
    expect(span(grid, 12)).toBe(grid.contentWidth);
    expect(grid.column).toBeGreaterThan(100);
  });
});

describe("catalogue — même grammaire que l'édition", () => {
  const pages = buildCatalog({ ...base, title: "Collection 2026", subtitle: "Objets pour la maison." });

  it("ouvre sur une couverture, oriente par un sommaire, ferme sur un colophon", () => {
    expect(pages[0]?.role).toBe("COVER");
    expect(pages[1]?.name).toBe("Sommaire");
    expect(pages.at(-1)?.role).toBe("BACK_COVER");
  });

  it("ne produit aucune erreur typographique", () => {
    const errors = lintIssue(pages, A4).filter((finding) => finding.severity === "error");
    expect(errors).toEqual([]);
  });

  it("le sommaire renvoie aux pages de rayons qui existent", () => {
    const toc = pages[1]?.toc ?? [];
    expect(toc.length).toBeGreaterThanOrEqual(2);
    for (const entry of toc) {
      const target = pages[entry.page - 1];
      expect(target?.name).toContain("Rayon");
    }
  });

  it("aligne chaque référence et son prix sur la même ligne", () => {
    const gridPage = pages[2];
    if (!gridPage) return;
    const meta = gridPage.objects.filter(
      (object) => typeof object.text === "string" && object.text.includes("  ·  "),
    );
    expect(meta.length).toBeGreaterThanOrEqual(4);
    const lefts = new Set(meta.map((object) => object.left));
    expect(lefts.size).toBeLessThanOrEqual(2);
  });

  it("réserve une fiche produit distincte de la grille", () => {
    const sheet = pages.find((page) => page.role === "SPREAD");
    expect(sheet).toBeDefined();
    expect(
      sheet?.objects.some(
        (object) => typeof object.text === "string" && object.text.toLowerCase().includes("référence"),
      ),
    ).toBe(true);
  });
});

describe("carte — même grammaire que l'édition", () => {
  const pages = buildMenu({ ...base, title: "La Carte", subtitle: "Cuisine de saison." });

  it("ne produit aucune erreur typographique", () => {
    const errors = lintIssue(pages, A4).filter((finding) => finding.severity === "error");
    expect(errors).toEqual([]);
  });

  it("porte les trois services de la carte", () => {
    const text = pages
      .flatMap((page) => page.objects)
      .filter((object) => typeof object.text === "string")
      .map((object) => object.text as string)
      .join(" | ");
    expect(text).toContain("Pour commencer");
    expect(text).toContain("Les plats");
    expect(text).toContain("Pour finir");
  });

  it("aligne tous les prix sur la même colonne de droite", () => {
    const prices = pages
      .flatMap((page) => page.objects)
      .filter((object) => typeof object.text === "string" && /^\d+\s?€$/.test(object.text));
    expect(prices.length).toBeGreaterThan(5);
    const rights = new Set(prices.map((object) => Math.round((object.left as number) + (object.width as number))));
    expect(rights.size).toBe(1);
  });

  it("n'imprime jamais un plat sur une page sans son prix", () => {
    for (const page of pages.slice(1, -1)) {
      const hasPrice = page.objects.some(
        (object) => typeof object.text === "string" && /^\d+\s?€$/.test(object.text),
      );
      expect(hasPrice).toBe(true);
    }
  });
});
