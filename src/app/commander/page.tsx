import { redirect } from "next/navigation";

// L'ancien catalogue « sur mesure » est masqué (code conservé dans ancien-catalogue.txt) : la boutique de modèles le remplace.
export default function CommanderPage() {
  redirect("/modeles");
}
