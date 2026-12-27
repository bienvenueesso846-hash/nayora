"use client";

import { useState, type FormEvent } from "react";

/** Saisie du nom du commerce, puis ouverture du paiement. Le prix affiché est celui du catalogue ; le serveur recalcule le sien. */
export function AcheterModele({ slug, titre, prixFcfa, ouvert }: { slug: string; titre: string; prixFcfa: number; ouvert: boolean }) {
  const [erreur, setErreur] = useState<string | null>(null);
  const [occupe, setOccupe] = useState(false);

  async function envoyer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const nomSalon = String(new FormData(e.currentTarget).get("nomSalon") ?? "");
    setOccupe(true);
    setErreur(null);
    try {
      const r = await fetch(`/api/modeles/${encodeURIComponent(slug)}/acheter`, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ nomSalon }) });
      const corps = (await r.json().catch(() => ({}))) as { url?: string; message?: string };
      if (r.status === 401) {
        window.location.href = `/connexion?next=${encodeURIComponent(`/modeles?m=${slug}`)}`;
        return;
      }
      if (r.ok && corps.url) {
        window.location.href = corps.url;
        return;
      }
      setErreur(corps.message ?? "Achat impossible pour le moment.");
    } catch {
      setErreur("Connexion impossible, réessaie.");
    }
    setOccupe(false);
  }

  if (!ouvert) return <p className="petit">L&apos;achat en ligne ouvre très bientôt. Reviens voir cette page.</p>;
  return (
    <form onSubmit={(e) => void envoyer(e)} aria-label={`Acheter ${titre}`}>
      <label htmlFor="nomSalon">Nom de votre commerce<span className="aide">Il sera écrit dans votre fichier. Exemple : Salon Belle Étoile</span></label>
      <input id="nomSalon" name="nomSalon" type="text" required minLength={2} maxLength={60} autoComplete="organization" />
      {erreur ? <p className="avis" data-ton="erreur" role="alert">{erreur}</p> : null}
      <div className="actions">
        <button type="submit" className="btn" disabled={occupe}>{occupe ? "Ouverture du paiement…" : `Acheter · ${prixFcfa.toLocaleString("fr-FR")} FCFA`}</button>
      </div>
      <p className="petit">Paiement par Mobile Money (T-Money, Moov Money) ou carte, sur la page sécurisée de FedaPay. Vous téléchargez vos fichiers juste après.</p>
    </form>
  );
}
