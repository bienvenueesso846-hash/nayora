import { emailProvider } from "@/lib/email/provider";
import { PRODUITS } from "../domain/catalogue";
import type { PrestationVue } from "./prestations";

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
const base = () => (process.env.NEXT_PUBLIC_APP_URL ?? "https://nayora-eight.vercel.app").replace(/\/$/, "");

/** Un e-mail ne doit jamais faire échouer une commande : l'échec est journalisé et rendu à l'appelant. */
async function envoyer(to: string, subject: string, text: string, replyTo?: string): Promise<boolean> {
  try {
    await emailProvider().send({
      to,
      subject,
      text,
      html: `<p>${esc(text).replace(/\n\n/g, "</p><p>").replace(/\n/g, "<br>")}</p>`,
      ...(replyTo ? { replyTo } : {}),
    });
    return true;
  } catch (error) {
    console.error("[prestation] e-mail non envoyé", to, subject, error);
    return false;
  }
}

/** Prévient les administrateurs (ADMIN_EMAILS) qu'une commande vient d'être payée. */
export async function prevenirNouvelleCommande(c: PrestationVue, emailClient: string): Promise<void> {
  const liste = (process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const nom = PRODUITS[c.produit].nom;
  for (const to of liste) {
    await envoyer(
      to,
      `Nouvelle commande payée : ${nom}`,
      `${emailClient} vient de payer « ${nom} » (${c.prixFcfa.toLocaleString("fr-FR")} FCFA).\n\nMarque : ${c.brief.marque}\n\nOuvrir la commande : ${base()}/admin/commandes/${c.id}`,
    );
  }
}

/** Prévient le client que sa création est prête. Renvoie false si l'e-mail n'a pas pu partir. */
export function prevenirLivraison(c: PrestationVue, emailClient: string): Promise<boolean> {
  const nom = PRODUITS[c.produit].nom;
  return envoyer(
    emailClient,
    `Votre ${nom.toLowerCase()} est prête`,
    `Bonjour,\n\nVotre commande « ${nom} » est prête. Vous pouvez la télécharger depuis votre espace :\n${base()}/commandes/${c.id}\n\nMerci de votre confiance,\nNAYORA`,
  );
}
