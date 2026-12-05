import type { Metadata } from "next";
import { redirect } from "next/navigation";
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
  if (!(await getSessionUser())) {
    if (paiement) redirect("/connexion");
    redirect(plan === "essentiel" || plan === "prestige" ? `/inscription?plan=${plan}` : "/inscription");
  }
  const etat = ETATS.find((e) => e === paiement);
  return <CreerForm paiementOuvert={paiementOuvert()} etat={etat} />;
}
