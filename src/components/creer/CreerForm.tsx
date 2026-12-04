"use client";

import { useEffect, useState, type FormEvent } from "react";
import { FORMATS, MOTS_MAX, PLANS, compterMots, formatsDuPlan, validerBrief, type Brief, type PlanId } from "@/modules/commande/domain/offre";
import { CSS } from "./styles";

const CLE = "nayora-brief";
const VIDE: Brief = { plan: "essentiel", format: "flyer", marque: "", contenu: "", whatsapp: "", lien: "" };

export function CreerForm({ paiementOuvert }: { paiementOuvert: boolean }) {
  const [brief, setBrief] = useState<Brief>(VIDE);
  const [erreurs, setErreurs] = useState<string[]>([]);
  const [garde, setGarde] = useState(false);

  // Confort local seulement : le brouillon reste sur cet appareil.
  useEffect(() => {
    try {
      const sauve = JSON.parse(localStorage.getItem(CLE) ?? "null") as Brief | null;
      if (sauve && sauve.plan in PLANS && sauve.format in FORMATS) setBrief({ ...VIDE, ...sauve });
    } catch {
      // Stockage indisponible : on repart d'un formulaire vide.
    }
  }, []);

  function changer(patch: Partial<Brief>) {
    setGarde(false);
    setBrief((b) => {
      const suite = { ...b, ...patch };
      if (!formatsDuPlan(suite.plan).includes(suite.format)) return { ...suite, format: "flyer" };
      return suite;
    });
  }

  // Bouton visible seulement quand le serveur a ouvert le paiement (test en bac à sable).
  async function payer() {
    setErreurs([]);
    try {
      const res = await fetch("/api/commandes", { method: "POST", body: JSON.stringify({ plan: brief.plan }) });
      if (res.status === 401) return window.location.assign("/connexion");
      const data = (await res.json()) as { url?: string };
      if (!data.url) throw new Error();
      window.location.assign(data.url);
    } catch {
      setErreurs(["Le paiement est indisponible pour le moment."]);
    }
  }

  function envoyer(e: FormEvent) {
    e.preventDefault();
    const liste = validerBrief(brief);
    setErreurs(liste);
    if (liste.length) return;
    try {
      localStorage.setItem(CLE, JSON.stringify(brief));
      setGarde(true);
    } catch {
      setErreurs(["Impossible d'enregistrer le brouillon sur cet appareil."]);
    }
  }

  const mots = compterMots(brief.contenu);

  return (
    <main className="creer">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <a href="/" className="retour">← NAYORA</a>
      <h1>Que voulez-vous créer ?</h1>
      <form onSubmit={envoyer} noValidate>
        <fieldset>
          <legend>1. Votre plan</legend>
          <div className="grille">
            {(Object.keys(PLANS) as PlanId[]).map((id) => (
              <button type="button" key={id} aria-pressed={brief.plan === id} onClick={() => changer({ plan: id })}>
                <strong>{PLANS[id].nom}</strong>
                <span>{PLANS[id].prixFcfa.toLocaleString("fr-FR")} FCFA · {PLANS[id].creations} créations</span>
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>2. Votre création</legend>
          <div className="grille">
            {formatsDuPlan(brief.plan).map((id) => (
              <button type="button" key={id} aria-pressed={brief.format === id} onClick={() => changer({ format: id })}>
                <strong>{FORMATS[id].nom}</strong>
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>3. Vos informations</legend>
          <label>Marque ou activité<input value={brief.marque} maxLength={80} onChange={(e) => changer({ marque: e.target.value })} /></label>
          <label>Votre besoin ou votre texte<textarea rows={8} value={brief.contenu} onChange={(e) => changer({ contenu: e.target.value })} /></label>
          <small>{mots.toLocaleString("fr-FR")} / {MOTS_MAX.toLocaleString("fr-FR")} mots</small>
          <label>Numéro WhatsApp (facultatif)<input inputMode="tel" value={brief.whatsapp} onChange={(e) => changer({ whatsapp: e.target.value })} /></label>
          <label>Lien de votre site (facultatif)<input inputMode="url" placeholder="https://" value={brief.lien} onChange={(e) => changer({ lien: e.target.value })} /></label>
        </fieldset>
        <div role="alert">{erreurs.map((m) => <p className="erreur" key={m}>{m}</p>)}</div>
        <button type="submit" className="principal">Enregistrer mon brouillon</button>
        <p role="status">{garde ? "Brouillon enregistré sur cet appareil." : ""}</p>
        {paiementOuvert ? (
          <button type="button" className="principal" onClick={payer}>Payer {PLANS[brief.plan].prixFcfa.toLocaleString("fr-FR")} FCFA</button>
        ) : (
          <p className="avis">La génération et le paiement ne sont pas encore ouverts. Rien n&apos;est envoyé ni facturé.</p>
        )}
      </form>
    </main>
  );
}
