import type { Metadata } from "next";
import { CreerForm } from "@/components/creer/CreerForm";

export const metadata: Metadata = { title: "Créer" };

export default function CreerPage() {
  return <CreerForm />;
}
