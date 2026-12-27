/** Client FedaPay minimal. La clé secrète ne quitte jamais le serveur. */

export interface Transaction {
  readonly id: string;
  readonly status: string;
  readonly amount: number;
  readonly commandeId: string;
  /** Renseigné pour une prestation du catalogue (vide pour l'ancien système de plans). */
  readonly prestationId: string;
  /** Renseigné pour l'achat d'un modèle. */
  readonly achatId: string;
  readonly userId: string;
  /**
   * Réponse brute de FedaPay. Sert uniquement à journaliser le motif d'un refus :
   * en réel, « Une erreur s'est produite » côté guichet ne dit rien, et c'est ici
   * que se trouve le code d'échec de l'opérateur.
   */
  readonly brut: Json;
}

type Json = Record<string, unknown>;
type Fetch = typeof fetch;

/** Le paiement reste fermé tant qu'on ne l'ouvre pas explicitement. */
export function paiementOuvert(): boolean {
  return process.env.PAIEMENT_OUVERT === "1" && Boolean(process.env.FEDAPAY_SECRET_KEY);
}

async function appel(chemin: string, init: RequestInit, f: Fetch): Promise<Json> {
  const cle = process.env.FEDAPAY_SECRET_KEY;
  if (!cle) throw new Error("FEDAPAY_SECRET_KEY manquante");
  // Bac à sable par défaut : le réel exige FEDAPAY_ENV=live.
  const base = process.env.FEDAPAY_ENV === "live" ? "https://api.fedapay.com" : "https://sandbox-api.fedapay.com";
  const res = await f(`${base}/v1${chemin}`, {
    ...init,
    cache: "no-store",
    headers: { Authorization: `Bearer ${cle}`, "Content-Type": "application/json" },
  });
  if (!res.ok) throw new Error(`FedaPay ${res.status}`);
  return (await res.json()) as Json;
}

function objet(corps: Json): Json {
  return (corps["v1/transaction"] ?? corps.transaction ?? corps) as Json;
}

export async function lireTransaction(id: string, f: Fetch = fetch): Promise<Transaction> {
  if (!/^\d+$/.test(id)) throw new Error("Identifiant de transaction invalide");
  const t = objet(await appel(`/transactions/${id}`, { method: "GET" }, f));
  const meta = (t.custom_metadata ?? {}) as Json;
  return {
    id: String(t.id),
    status: String(t.status),
    amount: Number(t.amount),
    commandeId: String(meta.commandeId ?? ""),
    prestationId: String(meta.prestationId ?? ""),
    achatId: String(meta.achatId ?? ""),
    userId: String(meta.userId ?? ""),
    brut: t,
  };
}

export async function creerPaiement(
  p: {
    montant: number;
    email: string;
    commandeId?: string;
    /** Prestation du catalogue : mutuellement exclusif avec commandeId. */
    prestationId?: string;
    /** Achat d'un modèle : mutuellement exclusif avec commandeId et prestationId. */
    achatId?: string;
    userId: string;
    retour: string;
    description?: string;
  },
  f: Fetch = fetch,
): Promise<{ transactionId: string; url: string }> {
  const t = objet(
    await appel("/transactions", {
      method: "POST",
      body: JSON.stringify({
        description: p.description ?? "NAYORA — créations",
        amount: p.montant,
        currency: { iso: "XOF" },
        callback_url: p.retour,
        customer: { email: p.email },
        custom_metadata: p.achatId
          ? { achatId: p.achatId, userId: p.userId }
          : p.prestationId
            ? { prestationId: p.prestationId, userId: p.userId }
            : { commandeId: p.commandeId, userId: p.userId },
      }),
    }, f),
  );
  if (!t.id) throw new Error("FedaPay : transaction sans identifiant");
  const jeton = await appel(`/transactions/${String(t.id)}/token`, { method: "POST" }, f);
  if (typeof jeton.url !== "string") throw new Error("FedaPay : lien de paiement absent");
  return { transactionId: String(t.id), url: jeton.url };
}
