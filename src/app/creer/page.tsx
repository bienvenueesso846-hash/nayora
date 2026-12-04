import type { Metadata } from "next";
import { CreerForm, type Etat } from "@/components/creer/CreerForm";
import { paiementOuvert } from "@/modules/commande/infrastructure/fedapay";

// Lu à chaque requête : ouvrir le paiement ne doit pas exiger une reconstruction.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Créer" };

const ETATS: Etat[] = ["ok", "refuse", "attente", "inconnue"];

export default async function CreerPage({ searchParams }: { searchParams: Promise<{ paiement?: string }> }) {
  const { paiement } = await searchParams;
  const etat = ETATS.find((e) => e === paiement);
  return <CreerForm paiementOuvert={paiementOuvert()} etat={etat} />;
}
