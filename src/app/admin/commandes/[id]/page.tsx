import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { DepotLivraison } from "@/components/commande/DepotLivraison";
import { Haut } from "@/components/commande/Haut";
import { PRODUITS } from "@/modules/prestation/domain/catalogue";
import { formaterTaille } from "@/modules/prestation/domain/fichiers";
import { LIBELLES, peutPasser, type Statut } from "@/modules/prestation/domain/statut";
import type { Contexte } from "@/modules/prestation/infrastructure/acces";
import { changerStatut, lireAdmin } from "@/modules/prestation/infrastructure/admin";
import { listerFichiers } from "@/modules/prestation/infrastructure/fichiers";
import { acteurCourant } from "@/modules/prestation/infrastructure/session";

export const dynamic = "force-dynamic";
export const metadata: Metadata = { title: "Commande — administration" };

const ERREURS: Record<string, string> = {
  aucune_livraison: "Déposez au moins un fichier avant de marquer la commande livrée.",
  transition: "Ce changement de statut n'est pas possible depuis l'état actuel.",
  introuvable: "Commande introuvable.",
  interdit: "Action non autorisée.",
};

export default async function AdminCommande({ params, searchParams }: { params: { id: string }; searchParams: { erreur?: string; ok?: string } }) {
  const a = await acteurCourant();
  if (!a) redirect(`/connexion?next=${encodeURIComponent(`/admin/commandes/${params.id}`)}`);
  if (!a.proprietaire) notFound();
  const ctx: Contexte = a.proprietaire;
  const c = await lireAdmin(ctx, params.id);
  if (!c) notFound();
  const produit = PRODUITS[c.produit];
  const fichiers = await listerFichiers(ctx, c.id);
  const joints = fichiers.filter((f) => f.role === "client");
  const livres = fichiers.filter((f) => f.role === "livraison");

  async function avancer(formData: FormData) {
    "use server";
    const vers = String(formData.get("vers") ?? "") as Statut;
    const r = await changerStatut(ctx, params.id, vers);
    if (!r.ok) redirect(`/admin/commandes/${params.id}?erreur=${r.erreur}`);
    redirect(`/admin/commandes/${params.id}?ok=${r.emailEnvoye === false ? "sans_email" : "1"}`);
  }

  return (
    <main className="cmd">
      <Haut />
      <div className="corps">
        <p className="sur"><Link href="/admin/commandes" className="lien">← Commandes</Link> · <span className="etat" data-s={c.statut}>{LIBELLES[c.statut]}</span></p>
        <h1>{produit.nom}{c.brief.marque ? ` · ${c.brief.marque}` : ""}</h1>
        {searchParams.erreur ? <p className="avis" role="alert" data-ton="erreur">{ERREURS[searchParams.erreur] ?? "Action impossible."}</p> : null}
        {searchParams.ok === "sans_email" ? <p className="avis" role="status" data-ton="attente">Commande livrée, mais l&apos;e-mail au client n&apos;a pas pu partir : prévenez-le vous-même (WhatsApp ci-dessous).</p> : null}
        {searchParams.ok === "1" ? <p className="avis" role="status" data-ton="ok">Statut mis à jour.</p> : null}

        <dl>
          <dt>Client</dt><dd>{c.client.nom ? `${c.client.nom} · ` : ""}{c.client.email}</dd>
          <dt>Prix</dt><dd>{c.prixFcfa.toLocaleString("fr-FR")} FCFA{c.payeeAt ? ` · payé le ${c.payeeAt.toLocaleDateString("fr-FR")}` : " · non payé"}</dd>
          <dt>Besoin</dt><dd>{c.brief.description}</dd>
          {produit.champs.map((ch) => (c.brief.champs[ch.id] ? [<dt key={`t${ch.id}`}>{ch.libelle}</dt>, <dd key={`d${ch.id}`}>{c.brief.champs[ch.id]}</dd>] : null))}
          {c.brief.whatsapp ? [<dt key="w">WhatsApp</dt>, <dd key="wd">{c.brief.whatsapp}</dd>] : null}
          {c.brief.lien ? [<dt key="l">Lien</dt>, <dd key="ld">{c.brief.lien}</dd>] : null}
          <dt>Vous livrez</dt><dd>{produit.livrable}</dd>
        </dl>

        {c.echanges.length ? (
          <>
            <h2>Échanges avec l&apos;assistant</h2>
            <dl>{c.echanges.map((e, i) => [<dt key={`t${i}`}>{e.role === "client" ? "Client" : "Assistant"}</dt>, <dd key={`d${i}`}>{e.texte}</dd>])}</dl>
          </>
        ) : null}

        <h2>Fichiers du client</h2>
        {joints.length === 0 ? <p className="petit">Aucun fichier joint.</p> : (
          <ul className="fichiers">
            {joints.map((f) => (<li key={f.id}><span>{f.nom} · {formaterTaille(f.taille)}</span><a className="lien" href={`/api/prestations/${c.id}/fichiers/${f.id}`}>Télécharger</a></li>))}
          </ul>
        )}

        {c.statut === "payee" || c.statut === "en_cours" || c.statut === "livree" ? (
          <>
            <h2>Livraison</h2>
            <DepotLivraison prestationId={c.id} deposes={livres.map((f) => ({ id: f.id, nom: f.nom, taille: f.taille }))} />
          </>
        ) : <p className="avis" data-ton="attente">Les actions de fabrication sont disponibles une fois la commande payée.</p>}

        <div className="actions">
          {peutPasser(c.statut, "en_cours") ? (
            <form action={avancer}><input type="hidden" name="vers" value="en_cours" /><button className="btn fantome" type="submit">Je commence la fabrication</button></form>
          ) : null}
          {peutPasser(c.statut, "livree") ? (
            <form action={avancer}><input type="hidden" name="vers" value="livree" /><button className="btn" type="submit">Marquer livrée et prévenir le client</button></form>
          ) : null}
        </div>
      </div>
    </main>
  );
}
