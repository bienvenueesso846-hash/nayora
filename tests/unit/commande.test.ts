import { describe, expect, it } from "vitest";
import { confirmerPaiement, creer, nouvelleCommande, peutCreer, solde } from "@/modules/commande/domain/commande";
import { COUTS, FORMATS, PLANS, compterMots, formatsDuPlan, validerBrief, type Brief } from "@/modules/commande/domain/offre";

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
    ["essentiel", 2500, 250, 50],
    ["prestige", 5000, 600, 150],
  ] as const)("%s : %i FCFA donne %i crédits + %i offerts", (plan, amount, base, bonus) => {
    expect(PLANS[plan].base).toBe(base);
    expect(PLANS[plan].bonus).toBe(bonus);
    expect(PLANS[plan].credits).toBe(base + bonus);
    const c = confirmerPaiement(nouvelleCommande(plan), { status: "approved", amount });
    expect(solde(c)).toBe(base + bonus);
  });

  it("décompte le coût du brouillon à la confirmation du paiement", () => {
    let c = creer(nouvelleCommande("essentiel"), "magazine");
    expect(peutCreer(c, "flyer")).toBe(false);
    c = confirmerPaiement(c, { status: "approved", amount: 2500 });
    expect(solde(c)).toBe(300 - COUTS.magazine);
  });

  it("consomme selon la création et refuse quand le solde ne suffit plus", () => {
    let c = confirmerPaiement(nouvelleCommande("essentiel"), { status: "approved", amount: 2500 });
    for (let i = 0; i < 3; i++) c = creer(c, "magazine");
    expect(solde(c)).toBe(0);
    expect(() => creer(c, "affiche")).toThrow();
    let d = confirmerPaiement(nouvelleCommande("essentiel"), { status: "approved", amount: 2500 });
    for (let i = 0; i < 10; i++) d = creer(d, "affiche");
    expect(solde(d)).toBe(0);
  });

  it("refuse un montant insuffisant ou un paiement non approuvé", () => {
    const c = nouvelleCommande("prestige");
    expect(confirmerPaiement(c, { status: "approved", amount: 2500 }).payee).toBe(false);
    expect(confirmerPaiement(c, { status: "pending", amount: 5000 }).payee).toBe(false);
  });

  it("ne redonne pas de crédits si la confirmation est rejouée", () => {
    const tx = { status: "approved", amount: 2500 };
    const utilisee = creer(confirmerPaiement(nouvelleCommande("essentiel"), tx), "flyer");
    expect(confirmerPaiement(utilisee, tx)).toEqual(utilisee);
  });

  it("chaque format a un coût et aucun ne dépasse le plus petit plan", () => {
    for (const id of Object.keys(FORMATS) as (keyof typeof FORMATS)[]) expect(COUTS[id]).toBeLessThanOrEqual(PLANS.essentiel.credits);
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
