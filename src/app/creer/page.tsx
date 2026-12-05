import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { signOut } from "@/auth";
import { estTesteur } from "@/modules/commande/domain/testeur";
import { getSessionUser } from "@/lib/auth/session";
import { CreerForm, type Etat } from "@/components/creer/CreerForm";
import { paiementOuvert } from "@/modules/commande/infrastructure/fedapay";

// Lu à chaque requête : ouvrir le paiement ne doit pas exiger une reconstruction.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Créer" };

const ETATS: Etat[] = ["ok", "refuse", "attente", "inconnue"];

export default async function CreerPage({ searchParams }: { searchParams: Promise<{ paiement?: string; plan?: string }> }) {
  const { paiement, plan } = await searchParams;
  // Le compte vient en premier : personne ne remplit un formulaire pour le perdre ensuite.
  const user = await getSessionUser();
  if (!user) {
    if (paiement) redirect("/connexion");
    redirect(plan === "essentiel" || plan === "prestige" ? `/inscription?plan=${plan}` : "/inscription");
  }
  const etat = ETATS.find((e) => e === paiement);
  async function deconnecter() {
    "use server";
    await signOut({ redirectTo: "/" });
  }

  return (
    <>
      <form action={deconnecter} style={{ display: "flex", flexWrap: "wrap", justifyContent: "flex-end", gap: 12, padding: "10px 16px", fontSize: 14, background: "#0a0b10", color: "#cfc9bb" }}>
        <span>Connecté : {user.email}</span>
        {estTesteur(user.email, process.env.EMAILS_TEST) && <strong style={{ color: "#7fd8a4" }}>Mode testeur actif : aucun paiement</strong>}
        <button type="submit" style={{ textDecoration: "underline", color: "#d6b25e" }}>Se déconnecter</button>
      </form>
      <CreerForm paiementOuvert={paiementOuvert()} etat={etat} />
    </>
  );
}
