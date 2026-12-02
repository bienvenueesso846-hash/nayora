import { describe, expect, it } from "vitest";
import {
  emptyScene,
  SCENE_VERSION,
  validateSavePayload,
} from "@/modules/project/domain/canvas-document";

function page(overrides: Record<string, unknown> = {}) {
  return {
    id: "page_1",
    position: 0,
    widthPx: 2480,
    heightPx: 3508,
    dpi: 300,
    role: "COVER",
    bleedMm: 3,
    safeMm: 5,
    canvasJson: { version: "5.3.0", objects: [{ type: "textbox", text: "Bonjour" }] },
    ...overrides,
  };
}

function element(overrides: Record<string, unknown> = {}) {
  return {
    id: "el_1",
    pageId: "page_1",
    kind: "LINK",
    config: { url: "https://nayora.app" },
    x: 0.1,
    y: 0.2,
    width: 0.3,
    height: 0.05,
    ...overrides,
  };
}

describe("enveloppe du document", () => {
  it("accepte un document minimal valide", () => {
    const result = validateSavePayload({ revision: 0, pages: [page()], elements: [] });
    expect(result.ok).toBe(true);
    expect(result.data?.pages).toHaveLength(1);
  });

  it("applique les valeurs par défaut des éléments interactifs", () => {
    const result = validateSavePayload({
      revision: 3,
      pages: [page()],
      elements: [element()],
    });
    expect(result.ok).toBe(true);
    expect(result.data?.elements[0]).toMatchObject({ rotation: 0, opacity: 1, visible: true });
  });

  it("refuse un scene graph Fabric 6", () => {
    const result = validateSavePayload({
      revision: 1,
      pages: [page({ canvasJson: { version: "6.0.0", objects: [] } })],
      elements: [],
    });
    expect(result.ok).toBe(false);
    expect(result.issues[0]?.path).toBe("pages.0.canvasJson.version");
  });

  it("refuse une révision négative", () => {
    const result = validateSavePayload({ revision: -1, pages: [page()], elements: [] });
    expect(result.ok).toBe(false);
  });

  it("refuse un document sans page", () => {
    const result = validateSavePayload({ revision: 0, pages: [], elements: [] });
    expect(result.ok).toBe(false);
  });
});

describe("intégrité de la pagination", () => {
  it("refuse deux pages à la même position", () => {
    const result = validateSavePayload({
      revision: 0,
      pages: [page({ id: "a", position: 0 }), page({ id: "b", position: 0 })],
      elements: [],
    });
    expect(result.ok).toBe(false);
    expect(result.issues[0]?.message).toMatch(/même position/);
  });

  it("refuse une numérotation trouée", () => {
    const result = validateSavePayload({
      revision: 0,
      pages: [page({ id: "a", position: 0 }), page({ id: "b", position: 2 })],
      elements: [],
    });
    expect(result.ok).toBe(false);
    expect(result.issues[0]?.message).toMatch(/suite continue/);
  });

  it("refuse un élément rattaché à une page absente", () => {
    const result = validateSavePayload({
      revision: 0,
      pages: [page()],
      elements: [element({ pageId: "page_ghost" })],
    });
    expect(result.ok).toBe(false);
    expect(result.issues[0]?.message).toMatch(/page absente/);
  });
});

describe("géométrie des éléments interactifs", () => {
  it("refuse des coordonnées hors de la page", () => {
    const result = validateSavePayload({
      revision: 0,
      pages: [page()],
      elements: [element({ x: 1.2 })],
    });
    expect(result.ok).toBe(false);
    expect(result.issues[0]?.path).toBe("elements.0.x");
  });

  it("refuse une largeur nulle", () => {
    const result = validateSavePayload({
      revision: 0,
      pages: [page()],
      elements: [element({ width: 0 })],
    });
    expect(result.ok).toBe(false);
  });

  it("refuse une marge de sécurité plus large que la page", () => {
    const result = validateSavePayload({
      revision: 0,
      pages: [page({ safeMm: 400 })],
      elements: [],
    });
    expect(result.ok).toBe(false);
  });
});

describe("fabrique de document", () => {
  it("produit un scene graph vide conforme à la version épinglée", () => {
    const scene = emptyScene();
    expect(scene.version).toBe(SCENE_VERSION);
    expect(scene.version).toMatch(/^5\.3\./);
    expect(scene.objects).toEqual([]);
  });
});
