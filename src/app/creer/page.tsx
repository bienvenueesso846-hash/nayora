import { redirect } from "next/navigation";

// L'ancien parcours « plans et crédits » est supprimé : la boutique de modèles le remplace.
export default function CreerPage() {
  redirect("/modeles");
}
