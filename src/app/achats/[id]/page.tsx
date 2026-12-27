import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Haut } from "@/components/commande/Haut";
import { requireUser } from "@/lib/auth/session";
import { lireAchat } from "@/modules/modele/infrastructure/achats";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Mon achat" };

const RETOURS: Record<string, { ton: "ok" | "attente" | "erreur"; texte: string }> = {
  ok: { ton: "ok", texte: "Paiement confirmé. Merci ! Vos fichiers sont prêts ci-dessous." },
  refuse: { ton: "erreur", texte: "L'opérateur a refusé la transaction. Aucun montant n'a été débité. Vérifiez le numéro et le solde, puis réessayez depuis la page des modèles." },
  attente: { ton: "attente", texte: "Paiement en attente de confirmation. Actualisez cette page dans un instant : le téléchargement apparaîtra dès que l'opérateur aura répondu." },
  inconnue: { ton: "attente", texte: "Nous n'avons pas pu vérifier ce paiement. S'il a été débité, il sera confirmé automatiquement : actualisez cette page dans quelques minutes." },
};

export default async function AchatPage({ params, searchParams }: { params: { id: string }; searchParams: { paiement?: string } }) {
  const user = await requireUser(`/connexion?next=${encodeURIComponent(`/achats/${params.id}`)}`);
  const a = await lireAchat(user.id, params.id);
  if (!a) notFound();
  const retour = searchParams.paiement ? RETOURS[searchParams.paiement] : undefined;
  return (
    <main className="cmd">
      <Haut />
      <div className="corps">
        <p className="sur">Achat</p>
        <h1>{a.titre}</h1>
        <p className="chapo">Fichier au nom de : <b>{a.nomSalon}</b> · {a.prixFcfa.toLocaleString("fr-FR")} FCFA</p>
        {retour ? <p className="avis" role="status" data-ton={retour.ton}>{retour.texte}</p> : null}
        {a.statut === "paye" ? (
          <section>
            <h2>Vos fichiers</h2>
            <p>Un seul téléchargement : le fichier vierge à votre nom, le fichier démo et le guide PDF d&apos;une page. Fonctionne sur Excel et Google Sheets (Fichier → Importer).</p>
            <div className="actions"><a className="btn" href={`/api/achats/${a.id}/telecharger`}>Télécharger mes fichiers</a></div>
          </section>
        ) : (
          <p className="avis" data-ton="attente">Le paiement n&apos;est pas terminé. <Link href={`/modeles`} className="lien">Retourner aux modèles</Link> pour recommencer.</p>
        )}
      </div>
    </main>
  );
}
