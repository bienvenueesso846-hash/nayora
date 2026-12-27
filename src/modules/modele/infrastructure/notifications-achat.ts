import { emailProvider } from "@/lib/email/provider";
import type { AchatVue } from "./achats";

const base = () => (process.env.NEXT_PUBLIC_APP_URL ?? "https://nayora-eight.vercel.app").replace(/\/$/, "");
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);

/** Prévient les administrateurs (ADMIN_EMAILS) qu'un modèle vient d'être acheté. Un échec d'e-mail est journalisé, jamais propagé. */
export async function prevenirNouvelAchat(a: AchatVue, emailClient: string): Promise<void> {
  const liste = (process.env.ADMIN_EMAILS ?? "").split(",").map((s) => s.trim()).filter(Boolean);
  const text = `${emailClient} vient d'acheter « ${a.titre} » (${a.prixFcfa.toLocaleString("fr-FR")} FCFA).\n\nNom du commerce écrit dans le fichier : ${a.nomSalon}\n\nHistorique : ${base()}/achats`;
  for (const to of liste) {
    try {
      await emailProvider().send({ to, subject: `Nouvel achat : ${a.titre}`, text, html: `<p>${esc(text).replace(/\n\n/g, "</p><p>").replace(/\n/g, "<br>")}</p>` });
    } catch (error) {
      console.error("[achat] e-mail non envoyé", to, error);
    }
  }
}
