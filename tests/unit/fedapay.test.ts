import { afterEach, describe, expect, it, vi } from "vitest";
import { creerPaiement, lireTransaction, paiementOuvert } from "@/modules/commande/infrastructure/fedapay";

const reponse = (corps: unknown, status = 200) => new Response(JSON.stringify(corps), { status });

describe("FedaPay", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("reste fermé sans ouverture explicite", () => {
    vi.stubEnv("FEDAPAY_SECRET_KEY", "sk_test");
    vi.stubEnv("PAIEMENT_OUVERT", "");
    expect(paiementOuvert()).toBe(false);
  });

  it("crée la transaction en bac à sable puis renvoie le lien", async () => {
    vi.stubEnv("FEDAPAY_SECRET_KEY", "sk_test");
    vi.stubEnv("FEDAPAY_ENV", "");
    const f = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(reponse({ "v1/transaction": { id: 42 } }))
      .mockResolvedValueOnce(reponse({ url: "https://exemple.test/payer" }));
    const p = await creerPaiement({ montant: 2500, email: "a@b.test", commandeId: "c1", userId: "u1", retour: "https://x.test/r" }, f);
    expect(p).toEqual({ transactionId: "42", url: "https://exemple.test/payer" });
    expect(String(f.mock.calls[0]?.[0])).toBe("https://sandbox-api.fedapay.com/v1/transactions");
  });

  it("refuse un identifiant forgé sans appeler le réseau", async () => {
    const f = vi.fn<typeof fetch>();
    await expect(lireTransaction("../customers", f)).rejects.toThrow();
    expect(f).not.toHaveBeenCalled();
  });

  it("marque une transaction d'achat de modèle avec achatId", async () => {
    vi.stubEnv("FEDAPAY_SECRET_KEY", "sk_test");
    const f = vi.fn<typeof fetch>()
      .mockResolvedValueOnce(reponse({ "v1/transaction": { id: 7 } }))
      .mockResolvedValueOnce(reponse({ url: "https://exemple.test/p" }));
    await creerPaiement({ montant: 1000, email: "a@b.test", achatId: "a1", userId: "u1", retour: "https://x.test/r" }, f);
    const corps = JSON.parse(String(f.mock.calls[0]?.[1]?.body)) as { custom_metadata: Record<string, string> };
    expect(corps.custom_metadata).toEqual({ achatId: "a1", userId: "u1" });
  });
});
