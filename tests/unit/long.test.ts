import { describe, expect, it } from "vitest";
import { decouper } from "@/modules/commande/domain/long";
import { compterMots } from "@/modules/commande/domain/offre";

describe("textes longs", () => {
  it("découpe 24 000 mots sans en perdre", () => {
    const parties = decouper("mot ".repeat(24_000));
    expect(parties).toHaveLength(10);
    expect(parties.reduce((n, p) => n + compterMots(p), 0)).toBe(24_000);
  });
});
