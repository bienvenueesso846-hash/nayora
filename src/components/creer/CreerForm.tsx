"use client";

import { useCallback, useEffect, useRef, useState, type ChangeEvent, type FormEvent } from "react";
import type { Contenu } from "@/modules/commande/domain/contenu";
import { marquerPhoto, trouverSujet } from "@/modules/commande/domain/cadrage";
import { encoderGrille, LARGEUR_MINIATURE } from "@/modules/studio/application/affiche";
import { COUTS, FORMATS, MOTS_MAX, PLANS, compterMots, formatsDuPlan, validerBrief, type Brief, type PlanId } from "@/modules/commande/domain/offre";
import { SEUIL_MOTS, decouper } from "@/modules/commande/domain/long";
import { NB_MODELES, graineModele } from "@/modules/commande/domain/style";
import { documentDocx } from "@/modules/commande/domain/docx";
import { estVisuel, rendre } from "@/modules/commande/domain/rendu";
import { CSS } from "./styles";

/** États possibles au retour de FedaPay, tels que l'URL les transporte. */
export type Etat = "ok" | "refuse" | "attente" | "inconnue";

/** Ce que le retour de FedaPay doit dire au client — jamais un échec muet. */
const RETOURS: Record<Etat, { ton: "ok" | "attente" | "erreur"; texte: string }> = {
  ok: { ton: "ok", texte: "Paiement confirmé. Vos crédits sont ajoutés à ce compte." },
  refuse: {
    ton: "erreur",
    texte:
      "L'opérateur a refusé la transaction. Aucun montant n'a été débité. Vérifiez le numéro et le solde, puis réessayez.",
  },
  attente: {
    ton: "attente",
    texte:
      "Nous n'avons pas encore reçu la confirmation de FedaPay. Si vous avez été débité, le crédit arrivera dès la confirmation — rien n'est perdu.",
  },
  inconnue: {
    ton: "erreur",
    texte:
      "Nous n'avons pas pu rattacher cette transaction à une commande. Aucun crédit n'a été appliqué. N'envoyez pas d'argent une seconde fois avant de nous l'écrire.",
  },
};

const CLE = "nayora-creation";
const VIDE: Brief = { plan: "essentiel", format: "flyer", marque: "", contenu: "", whatsapp: "", lien: "" };

interface Creation {
  id?: string | null;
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
  const url = toile.toDataURL("image/jpeg", 0.78);
  // Repère le sujet sur une miniature : le cadrage ne le coupera jamais.
  try {
    const mini = document.createElement("canvas");
    const k = 64 / Math.max(toile.width, toile.height);
    mini.width = Math.max(8, Math.round(toile.width * k));
    mini.height = Math.max(8, Math.round(toile.height * k));
    const ctx = mini.getContext("2d", { willReadFrequently: true });
    if (!ctx) return url;
    ctx.drawImage(toile, 0, 0, mini.width, mini.height);
    const sujet = trouverSujet(ctx.getImageData(0, 0, mini.width, mini.height).data, mini.width, mini.height);
    // Grille d'analyse du moteur Studio (cadrage et contrôle qualité des affiches) : elle voyage dans l'URL de la photo.
    let grille: string | undefined;
    try {
      const g = document.createElement("canvas");
      const kg = LARGEUR_MINIATURE / Math.max(toile.width, toile.height);
      g.width = Math.max(8, Math.round(toile.width * kg));
      g.height = Math.max(8, Math.round(toile.height * kg));
      const cg = g.getContext("2d", { willReadFrequently: true });
      if (cg) {
        cg.drawImage(toile, 0, 0, g.width, g.height);
        grille = encoderGrille(cg.getImageData(0, 0, g.width, g.height).data, g.width, g.height);
      }
    } catch {
      grille = undefined;
    }
    return marquerPhoto(url, toile.width, toile.height, sujet, grille);
  } catch {
    return url;
  }
}

function telecharger(nom: string, html: BlobPart, type: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([html], { type }));
  a.download = nom;
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 4000);
}

class Sature extends Error {}

/** Le quota de l'IA se recharge chaque minute : on patiente au lieu d'échouer. */
async function patienter<T>(action: () => Promise<T>, signaler: (m: string) => void): Promise<T> {
  for (let essai = 0; ; essai++) {
    try {
      return await action();
    } catch (e) {
      if (!(e instanceof Sature) || essai >= 6) throw e;
      signaler("L'IA reprend son souffle, patientez 30 secondes…");
      await new Promise((r) => setTimeout(r, 30_000));
    }
  }
}

async function api<T>(url: string, corps?: unknown): Promise<T> {
  const res = await fetch(url, corps === undefined ? undefined : { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(corps) });
  if (res.status === 401) {
    window.location.assign("/connexion");
    throw new Error("Connectez-vous.");
  }
  const data = (await res.json().catch(() => ({}))) as T & { message?: string; error?: string };
  if (res.status === 429) throw new Sature(data.message ?? "IA saturée. Réessayez dans une minute.");
  if (!res.ok) throw new Error(data.message ?? "Service indisponible pour le moment. Réessayez.");
  return data;
}

export function CreerForm({ paiementOuvert, etat }: { paiementOuvert: boolean; etat?: Etat }) {
  const retour = etat ? RETOURS[etat] : undefined;
  const [brief, setBrief] = useState<Brief>(VIDE);
  const [photos, setPhotos] = useState<string[]>([]);
  const [creation, setCreation] = useState<Creation | null>(null);
  const [erreurs, setErreurs] = useState<string[]>([]);
  const [info, setInfo] = useState("");
  const [occupe, setOccupe] = useState(false);
  const [anciennes, setAnciennes] = useState<{ id: string; titre: string; date: string }[]>([]);
  const cadre = useRef<HTMLIFrameElement>(null);
  const [lien, setLien] = useState("");
  const [credits, setCredits] = useState<number | null | undefined>(undefined);

  useEffect(() => {
    fetch("/api/creations")
      .then((r) => r.json())
      .then((d: { creations?: { id: string; titre: string; date: string }[]; credits?: number | null }) => {
        setAnciennes(d.creations ?? []);
        setCredits(d.credits);
      })
      .catch(() => setAnciennes([]));
  }, [creation?.id]);

  async function reprendre(id: string) {
    setErreurs([]);
    setLien("");
    try {
      const c = await api<Creation>(`/api/creations/${id}`);
      setBrief({ ...c.brief, contenu: "" });
      setPhotos(c.photos);
      garder(c);
    } catch (e) {
      setErreurs([e instanceof Error ? e.message : "Reprise impossible."]);
    }
  }

  async function enregistrer(publier: boolean) {
    if (!creation?.id) return setErreurs(["La sauvegarde en ligne n'est pas encore disponible pour cette création."]);
    setErreurs([]);
    try {
      const r = await api<{ chemin: string | null }>(`/api/creations/${creation.id}`, { photos: creation.photos, publier, graine: creation.contenu?.graine });
      if (r.chemin) setLien(window.location.origin + r.chemin);
      else setInfo("Création et photos sauvegardées en ligne.");
    } catch (e) {
      setErreurs([e instanceof Error ? e.message : "Sauvegarde impossible."]);
    }
  }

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
      let envoi = brief;
      if (compterMots(brief.contenu) > SEUIL_MOTS) {
        const parties = decouper(brief.contenu);
        const notes: string[] = [];
        for (const [i, morceau] of parties.entries()) {
          setInfo(`Lecture de votre texte : partie ${i + 1} sur ${parties.length}. Gardez cette page ouverte.`);
          const r = await patienter(() => api<{ notes: string }>("/api/creations/condenser", { plan: brief.plan, morceau }), setInfo);
          notes.push(r.notes);
        }
        envoi = { ...brief, contenu: notes.join("\n\n") };
      }
      setInfo("Composition de votre création…");
      const r = await patienter(() => api<Pick<Creation, "id" | "jeton" | "apercu" | "contenu">>("/api/creations", envoi), setInfo);
      setLien("");
      // Le texte long reste hors du stockage local, limité en taille.
      garder({ ...r, brief: { ...brief, contenu: brief.contenu.slice(0, 20_000) }, photos });
      setInfo("");
    } catch (err) {
      setErreurs([err instanceof Error ? err.message : "La création a échoué."]);
      setInfo("");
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
      {retour ? (
        <p className="avis" role="status" data-ton={retour.ton}>
          {retour.texte}
        </p>
      ) : null}
      <form onSubmit={creer} noValidate>
        <fieldset>
          <legend>1. Votre plan</legend>
          <div className="grille">
            {(Object.keys(PLANS) as PlanId[]).map((id) => (
              <button type="button" key={id} aria-pressed={brief.plan === id} onClick={() => changer({ plan: id })}>
                <strong>{PLANS[id].nom}</strong>
                <span>{PLANS[id].prixFcfa.toLocaleString("fr-FR")} FCFA · {PLANS[id].credits} crédits</span>
                <span>{PLANS[id].base} + {PLANS[id].bonus} offerts</span>
              </button>
            ))}
          </div>
        </fieldset>
        <fieldset>
          <legend>2. Votre création</legend>
          {typeof credits === "number" && credits > 0 ? <p className="avis" role="status">Votre solde : <strong>{credits.toLocaleString("fr-FR")} crédits</strong></p> : null}
          <div className="grille">
            {formatsDuPlan(brief.plan).map((id) => (
              <button type="button" key={id} aria-pressed={brief.format === id} onClick={() => changer({ format: id })}>
                <strong>{FORMATS[id].nom}</strong>
                <span>{COUTS[id]} crédits</span>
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
          <iframe ref={cadre} title="Résultat" srcDoc={html} sandbox="allow-scripts allow-downloads allow-modals allow-forms" />
          <button
            type="button"
            className="principal"
            onClick={() => creation.contenu && (setLien(""), garder({ ...creation, contenu: { ...creation.contenu, graine: graineModele(Math.floor(Math.random() * NB_MODELES)) } }))}
          >
            ✨ Essayer un autre style
          </button>
          <button type="button" onClick={() => void enregistrer(false)}>Sauvegarder en ligne</button>
          {creation.brief.plan === "prestige" && ["pageVente", "magazine"].includes(creation.brief.format) && (
            <button type="button" onClick={() => void enregistrer(true)}>Mettre en ligne et obtenir mon lien</button>
          )}
          {lien && <p>Votre lien : <a href={lien} target="_blank" rel="noreferrer">{lien}</a></p>}
          {/* Téléchargements adaptés au type : images (PNG, PDF, vidéo) dans la page ci-dessus. */}
          {!estVisuel(creation.brief.format) && (
            <>
              <button type="button" className="principal" onClick={() => cadre.current?.contentWindow?.print()}>Télécharger en PDF</button>
              {creation.brief.plan === "prestige" && (
                <button type="button" onClick={() => creation.contenu && telecharger("nayora.docx", documentDocx(creation.contenu, { ...creation.brief, format: creation.brief.format, photos: creation.photos }), "application/vnd.openxmlformats-officedocument.wordprocessingml.document")}>
                  Télécharger pour Word (.docx)
                </button>
              )}
              <button type="button" onClick={() => telecharger("nayora.html", html, "text/html")}>
                {["pageVente", "tableauVente"].includes(creation.brief.format) ? "Télécharger la page web (HTML)" : "Télécharger la version feuilletable (HTML)"}
              </button>
            </>
          )}
        </section>
      )}

      {anciennes.length > 0 && (
        <section className="apercu">
          <h2>Mes créations</h2>
          {anciennes.map((a) => (
            <button type="button" key={a.id} onClick={() => void reprendre(a.id)}>
              {a.titre} · {new Date(a.date).toLocaleDateString("fr-FR")}
            </button>
          ))}
        </section>
      )}
    </main>
  );
}
