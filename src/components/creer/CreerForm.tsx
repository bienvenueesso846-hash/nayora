"use client";

import { useCallback, useEffect, useState, type ChangeEvent, type FormEvent } from "react";
import type { Contenu } from "@/modules/commande/domain/contenu";
import { FORMATS, MOTS_MAX, PLANS, compterMots, formatsDuPlan, validerBrief, type Brief, type PlanId } from "@/modules/commande/domain/offre";
import { estVisuel, rendre } from "@/modules/commande/domain/rendu";
import { CSS } from "./styles";

const CLE = "nayora-creation";
const VIDE: Brief = { plan: "essentiel", format: "flyer", marque: "", contenu: "", whatsapp: "", lien: "" };

interface Creation {
  jeton: string;
  brief: Brief;
  photos: string[];
  apercu: { titre: string; accroche: string; sommaire: string[] };
  contenu: Contenu | null;
}

/** Réduit la photo sur l'appareil : rien n'est envoyé au serveur. */
async function reduire(fichier: File): Promise<string> {
  const image = await createImageBitmap(fichier);
  const echelle = Math.min(1, 1000 / Math.max(image.width, image.height));
  const toile = document.createElement("canvas");
  toile.width = Math.round(image.width * echelle);
  toile.height = Math.round(image.height * echelle);
  toile.getContext("2d")?.drawImage(image, 0, 0, toile.width, toile.height);
  return toile.toDataURL("image/jpeg", 0.78);
}

function telecharger(nom: string, html: string, type: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([html], { type }));
  a.download = nom;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

async function api<T>(url: string, corps: unknown): Promise<T> {
  const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corps) });
  if (res.status === 401) {
    window.location.assign("/connexion");
    throw new Error("Connectez-vous.");
  }
  const data = (await res.json().catch(() => ({}))) as T & { message?: string; error?: string };
  if (!res.ok) throw new Error(data.message ?? "Service indisponible pour le moment. Réessayez.");
  return data;
}

export function CreerForm({ paiementOuvert }: { paiementOuvert: boolean }) {
  const [brief, setBrief] = useState<Brief>(VIDE);
  const [photos, setPhotos] = useState<string[]>([]);
  const [creation, setCreation] = useState<Creation | null>(null);
  const [erreurs, setErreurs] = useState<string[]>([]);
  const [info, setInfo] = useState("");
  const [occupe, setOccupe] = useState(false);

  const garder = useCallback((c: Creation) => {
    setCreation(c);
    try {
      localStorage.setItem(CLE, JSON.stringify(c));
    } catch {
      setInfo("Cet appareil ne peut pas mémoriser la création : gardez cette page ouverte.");
    }
  }, []);

  const ouvrir = useCallback(async (c: Creation) => {
    try {
      const r = await api<{ contenu: Contenu }>("/api/creations/ouvrir", { jeton: c.jeton });
      garder({ ...c, contenu: r.contenu });
      setInfo("Paiement confirmé : votre création est ouverte.");
    } catch (e) {
      setErreurs([e instanceof Error ? e.message : "Ouverture impossible."]);
    }
  }, [garder]);

  // Au retour du paiement, la création mémorisée s'ouvre toute seule.
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const voulu = params.get("plan");
    if (voulu === "essentiel" || voulu === "prestige") setBrief((b) => ({ ...b, plan: voulu }));
    try {
      const c = JSON.parse(localStorage.getItem(CLE) ?? "null") as Creation | null;
      if (!c?.jeton) return;
      setCreation(c);
      setBrief(c.brief);
      setPhotos(c.photos);
      if (!c.contenu && params.has("paiement")) void ouvrir(c);
    } catch {
      // Stockage indisponible ou illisible : formulaire vide.
    }
  }, [ouvrir]);

  function changer(patch: Partial<Brief>) {
    setBrief((b) => {
      const suite = { ...b, ...patch };
      return formatsDuPlan(suite.plan).includes(suite.format) ? suite : { ...suite, format: "flyer" };
    });
  }

  async function ajouterPhotos(e: ChangeEvent<HTMLInputElement>) {
    const fichiers = [...(e.target.files ?? [])].slice(0, 4);
    try {
      setPhotos(await Promise.all(fichiers.map(reduire)));
    } catch {
      setErreurs(["Une photo est illisible. Utilisez des images JPG ou PNG."]);
    }
  }

  async function creer(e: FormEvent) {
    e.preventDefault();
    const liste = validerBrief(brief);
    setErreurs(liste);
    setInfo("");
    if (liste.length) return;
    setOccupe(true);
    try {
      const r = await api<Pick<Creation, "jeton" | "apercu" | "contenu">>("/api/creations", brief);
      garder({ ...r, brief, photos });
    } catch (err) {
      setErreurs([err instanceof Error ? err.message : "La création a échoué."]);
    } finally {
      setOccupe(false);
    }
  }

  async function payer() {
    setErreurs([]);
    try {
      const r = await api<{ url: string }>("/api/commandes", { plan: brief.plan });
      window.location.assign(r.url);
    } catch (e) {
      setErreurs([e instanceof Error ? e.message : "Paiement indisponible."]);
    }
  }

  const mots = compterMots(brief.contenu);
  const html = creation?.contenu
    ? rendre(creation.contenu, { ...creation.brief, photos: creation.photos })
    : null;

  return (
    <main className="creer">
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <a href="/" className="retour">← NAYORA</a>
      <h1>Que voulez-vous créer ?</h1>
      <form onSubmit={creer} noValidate>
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
          <label>Vos photos (4 maximum)<input type="file" accept="image/*" multiple onChange={ajouterPhotos} /></label>
          <label>Numéro WhatsApp avec indicatif (facultatif)<input inputMode="tel" placeholder="228 …" value={brief.whatsapp} onChange={(e) => changer({ whatsapp: e.target.value })} /></label>
          <label>Lien de votre site (facultatif)<input inputMode="url" placeholder="https://" value={brief.lien} onChange={(e) => changer({ lien: e.target.value })} /></label>
        </fieldset>
        <div role="alert">{erreurs.map((m) => <p className="erreur" key={m}>{m}</p>)}</div>
        <button type="submit" className="principal" disabled={occupe}>{occupe ? "Création en cours…" : "Créer maintenant"}</button>
        <p role="status">{info}</p>
      </form>

      {creation && !html && (
        <section className="apercu">
          <span className="filigrane">APERÇU</span>
          <h2>{creation.apercu.titre}</h2>
          <p>{creation.apercu.accroche}</p>
          <ol>{creation.apercu.sommaire.map((t, i) => <li key={i}>{t}</li>)}</ol>
          {paiementOuvert ? (
            <>
              <button type="button" className="principal" onClick={payer}>Payer {PLANS[creation.brief.plan].prixFcfa.toLocaleString("fr-FR")} FCFA et ouvrir</button>
              <button type="button" onClick={() => void ouvrir(creation)}>J&apos;ai déjà payé</button>
            </>
          ) : (
            <p className="avis">Le paiement n&apos;est pas encore ouvert.</p>
          )}
        </section>
      )}

      {creation && html && (
        <section className="resultat">
          <h2>Votre création</h2>
          <iframe title="Résultat" srcDoc={html} sandbox="allow-scripts allow-downloads allow-modals allow-forms" />
          <button type="button" className="principal" onClick={() => telecharger("nayora.html", html, "text/html")}>Télécharger la création</button>
          {creation.brief.plan === "prestige" && !estVisuel(creation.brief.format) && (
            <button type="button" onClick={() => telecharger("nayora.doc", html, "application/msword")}>Télécharger pour Word</button>
          )}
        </section>
      )}
    </main>
  );
}
