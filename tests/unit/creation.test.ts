import { describe, expect, it, vi } from "vitest";
import { normaliser } from "@/modules/commande/domain/contenu";
import { rendre } from "@/modules/commande/domain/rendu";
import { descellerOuNull, sceller } from "@/modules/commande/infrastructure/jeton";

const contenu = normaliser({ titre: "<script>x</script>", blocs: [{ titre: "A", texte: "b", graphe: { donnees: [{ label: "a", valeur: 1 }, { label: "b", valeur: "z" }] } }] });

describe("création", () => {
  it("écarte les données douteuses et refuse une réponse vide", () => {
    expect(contenu.blocs[0]?.graphe).toBeNull();
    expect(() => normaliser({})).toThrow();
  });

  it.each(["flyer", "carrousel", "pageVente", "magazine"])("%s : échappe le texte et filtre liens et photos", (format) => {
    const html = rendre(contenu, { format, marque: "M", whatsapp: "", lien: "javascript:alert(1)", photos: ['x" onerror="y'] });
    expect(html).not.toContain("<script>x");
    expect(html).not.toContain("javascript:alert");
    expect(html).not.toContain('onerror="y');
  });

  it("le résultat scellé est illisible et infalsifiable", () => {
    vi.stubEnv("AUTH_SECRET", "secret-de-test");
    const jeton = sceller({ userId: "u", commandeId: "c", contenu });
    expect(descellerOuNull(jeton)?.userId).toBe("u");
    expect(descellerOuNull(`${jeton.slice(0, -4)}AAAA`)).toBeNull();
    vi.unstubAllEnvs();
  });
});
