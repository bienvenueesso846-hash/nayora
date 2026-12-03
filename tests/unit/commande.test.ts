import { describe, expect, it } from "vitest";
import { confirmerPaiement, creer, nouvelleCommande, peutCreer, restantes } from "@/modules/commande/domain/commande";
import { compterMots, formatsDuPlan, validerBrief, type Brief } from "@/modules/commande/domain/offre";

const brief: Brief = {
  plan: "essentiel",
  format: "flyer",
  marque: "Maison Kente",
  contenu: "Ouverture de notre boutique de mode à Lomé ce samedi matin à dix heures",
  whatsapp: "",
  lien: "",
};

describe("crédits", () => {
  it.each([
    ["essentiel", 2500, 2],
    ["prestige", 5000, 3],
  ] as const)("%s : %i FCFA donne %i créations, brouillon compris", (plan, amount, total) => {
    let c = creer(nouvelleCommande(plan));
    expect(peutCreer(c)).toBe(false);
    c = confirmerPaiement(c, { status: "approved", amount });
    expect(restantes(c)).toBe(total - 1);
    for (let i = 1; i < total; i++) c = creer(c);
    expect(() => creer(c)).toThrow();
  });

  it("refuse un montant insuffisant ou un paiement non approuvé", () => {
    const c = nouvelleCommande("prestige");
    expect(confirmerPaiement(c, { status: "approved", amount: 2500 }).payee).toBe(false);
    expect(confirmerPaiement(c, { status: "pending", amount: 5000 }).payee).toBe(false);
  });

  it("ne redonne pas de crédits si la confirmation est rejouée", () => {
    const tx = { status: "approved", amount: 2500 };
    const utilisee = creer(confirmerPaiement(nouvelleCommande("essentiel"), tx));
    expect(confirmerPaiement(utilisee, tx)).toEqual(utilisee);
  });
});

describe("brief", () => {
  it("accepte un brief complet", () => expect(validerBrief(brief)).toEqual([]));
  it("réserve le tableau de vente au plan Prestige", () => {
    expect(formatsDuPlan("essentiel")).not.toContain("tableauVente");
    expect(validerBrief({ ...brief, format: "tableauVente" })).toHaveLength(1);
  });
  it("limite le texte à 24 000 mots", () => {
    expect(validerBrief({ ...brief, contenu: "mot ".repeat(24_000) })).toEqual([]);
    expect(validerBrief({ ...brief, contenu: "mot ".repeat(24_001) })).toHaveLength(1);
    expect(compterMots("  deux   mots ")).toBe(2);
  });
  it("refuse un lien dangereux et un numéro trop court", () => {
    expect(validerBrief({ ...brief, lien: "javascript:alert(1)", whatsapp: "123" })).toHaveLength(2);
  });
});
