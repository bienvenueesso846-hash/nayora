import { describe, expect, it } from "vitest";
import { estTesteur } from "@/modules/commande/domain/testeur";

describe("mode testeur", () => {
  it("n'ouvre rien sans liste", () => {
    expect(estTesteur("a@b.test", undefined)).toBe(false);
    expect(estTesteur("", "")).toBe(false);
  });
  it("reconnaît uniquement les adresses listées", () => {
    expect(estTesteur("Moi@B.test", " moi@b.test , x@y.test")).toBe(true);
    expect(estTesteur("oi@b.test", "moi@b.test")).toBe(false);
  });
});
