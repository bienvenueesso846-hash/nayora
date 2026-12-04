import type { Metadata } from "next";
import { CreerForm } from "@/components/creer/CreerForm";
import { paiementOuvert } from "@/modules/commande/infrastructure/fedapay";

// Lu à chaque requête : ouvrir le paiement ne doit pas exiger une reconstruction.
export const dynamic = "force-dynamic";

export const metadata: Metadata = { title: "Créer" };

export default function CreerPage() {
  return <CreerForm paiementOuvert={paiementOuvert()} />;
}
