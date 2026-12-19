import type { Metadata } from "next";
import { notFound, redirect } from "next/navigation";
import { CommandeForm } from "@/components/commande/CommandeForm";
import { Haut } from "@/components/commande/Haut";
import { requireUser } from "@/lib/auth/session";
import { paiementOuvert } from "@/modules/commande/infrastructure/fedapay";
import { PRODUITS } from "@/modules/prestation/domain/catalogue";
import { formaterTaille } from "@/modules/prestation/domain/fichiers";
import { LIBELLES, brouillonModifiable } from "@/modules/prestation/domain/statut";
import { annuler, lireClient } from "@/modules/prestation/infrastructure/prestations";
import { listerFichiers } from "@/modules/prestation/infrastructure/fichiers";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Ma commande" };

const RETOURS: Record<string, { ton: "ok" | "attente" | "erreur"; texte: string }> = {
  ok: { ton: "ok", texte: "Paiement confirmé. Votre commande est bien reçue : la fabrication peut commencer." },
  refuse: { ton: "erreur", texte: "L'opérateur a refusé la transaction. Aucun montant n'a été débité. Vérifiez le numéro et le solde, puis réessayez." },
  attente: { ton: "attente", texte: "Paiement en attente de confirmation. Cette page se mettra à jour dès que l'opérateur aura répondu : actualisez-la dans un instant." },
  inconnue: { ton: "attente", texte: "Nous n'avons pas pu vérifier ce paiement. S'il a été débité, il sera confirmé automatiquement ; sinon réessayez." },
};

export default async function CommandePage({ params, searchParams }: { params: { id: string }; searchParams: { paiement?: string } }) {
  const user = await requireUser(`/connexion?next=${encodeURIComponent(`/commandes/${params.id}`)}`);
  const c = await lireClient(user.id, params.id);
  if (!c) notFound();
  const produit = PRODUITS[c.produit];
  const fichiers = await listerFichiers({ userId: user.id, admin: false }, c.id);
  const retour = searchParams.paiement ? RETOURS[searchParams.paiement] : undefined;

  async function annulerCommande() {
    "use server";
    await annuler(user.id, params.id);
    redirect(`/commandes/${params.id}`);
  }

  const clients = fichiers.filter((f) => f.role === "client");
  const livraisons = fichiers.filter((f) => f.role === "livraison");

  return (
    <main className="cmd">
      <Haut />
      <div className="corps">
        <p className="sur">Commande · <span className="etat" data-s={c.statut}>{LIBELLES[c.statut]}</span></p>
        <h1>{produit.nom}{c.brief.marque ? ` · ${c.brief.marque}` : ""}</h1>
        {retour ? <p className="avis" role="status" data-ton={retour.ton}>{retour.texte}</p> : null}

        {c.statut === "livree" ? (
          <section>
            <h2>Votre création est prête</h2>
            {livraisons.length === 0 ? (
              <p className="avis" data-ton="attente">Les fichiers arrivent. Actualisez la page dans un instant.</p>
            ) : (
              <ul className="fichiers">
                {livraisons.map((f) => (
                  <li key={f.id}>
                    <span>{f.nom} · {formaterTaille(f.taille)}</span>
                    <a className="btn" href={`/api/prestations/${c.id}/fichiers/${f.id}`}>Télécharger</a>
                  </li>
                ))}
              </ul>
            )}
          </section>
        ) : null}

        {c.statut === "payee" || c.statut === "en_cours" ? (
          <p className="avis" data-ton="attente">
            {c.statut === "payee" ? "Votre paiement est reçu. Votre création sera fabriquée puis déposée ici." : "Votre création est en cours de fabrication. Elle sera déposée ici dès qu'elle sera prête."}
          </p>
        ) : null}

        {brouillonModifiable(c.statut) ? (
          <>
            <h2>Votre demande</h2>
            <CommandeForm
              produit={c.produit}
              prestation={{ id: c.id, brief: c.brief, prixFcfa: c.prixFcfa, fichiers: clients.map((f) => ({ id: f.id, nom: f.nom, taille: f.taille })) }}
              paiementOuvert={paiementOuvert()}
            />
            <form action={annulerCommande} className="actions"><button type="submit" className="lien">Annuler cette commande</button></form>
          </>
        ) : (
          <>
            <h2>Votre demande</h2>
            <dl>
              <dt>Prix payé</dt><dd>{c.prixFcfa.toLocaleString("fr-FR")} FCFA</dd>
              <dt>Marque ou activité</dt><dd>{c.brief.marque}</dd>
              <dt>Besoin</dt><dd>{c.brief.description}</dd>
              {produit.champs.map((ch) => (c.brief.champs[ch.id] ? [<dt key={`t${ch.id}`}>{ch.libelle}</dt>, <dd key={`d${ch.id}`}>{c.brief.champs[ch.id]}</dd>] : null))}
              {c.brief.whatsapp ? [<dt key="w">WhatsApp</dt>, <dd key="wd">{c.brief.whatsapp}</dd>] : null}
              {c.brief.lien ? [<dt key="l">Lien</dt>, <dd key="ld">{c.brief.lien}</dd>] : null}
            </dl>
            {clients.length ? (
              <>
                <h2>Fichiers joints</h2>
                <ul className="fichiers">
                  {clients.map((f) => (
                    <li key={f.id}><span>{f.nom} · {formaterTaille(f.taille)}</span><a className="lien" href={`/api/prestations/${c.id}/fichiers/${f.id}`}>Télécharger</a></li>
                  ))}
                </ul>
              </>
            ) : null}
          </>
        )}
      </div>
    </main>
  );
}
