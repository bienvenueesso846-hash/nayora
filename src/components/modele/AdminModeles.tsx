"use client";

import { useRouter } from "next/navigation";
import { useState, type FormEvent } from "react";
import {
  APPAREILS,
  CONTENUS,
  COULEURS,
  LIBELLE_APPAREIL,
  LIBELLE_CONTENU,
  LIBELLE_COULEUR,
  MAX_PAQUET,
} from "@/modules/modele/domain/modele";
import type { ModeleAdmin } from "@/modules/modele/infrastructure/modeles";

type Retour = { ton: "ok" | "erreur"; texte: string } | null;

async function appeler(url: string, init: RequestInit): Promise<{ ok: boolean; corps: Record<string, unknown> }> {
  const r = await fetch(url, init);
  const corps = (await r.json().catch(() => ({}))) as Record<string, unknown>;
  return { ok: r.ok, corps };
}
const message = (c: Record<string, unknown>, defaut: string) => (typeof c.message === "string" ? c.message : defaut);
const coche = (v: boolean) => (v ? "✓" : "✗");

export function AdminModeles({ modeles }: { modeles: readonly ModeleAdmin[] }) {
  const routeur = useRouter();
  const [retour, setRetour] = useState<Retour>(null);
  const [occupe, setOccupe] = useState(false);
  const [edition, setEdition] = useState<string | null>(null);

  async function agir(f: () => Promise<Retour>) {
    setOccupe(true);
    setRetour(null);
    try {
      setRetour(await f());
      routeur.refresh();
    } catch {
      setRetour({ ton: "erreur", texte: "Connexion impossible, réessaie." });
    } finally {
      setOccupe(false);
    }
  }

  function creer(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const form = e.currentTarget;
    void agir(async () => {
      const r = await appeler("/api/admin/modeles", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          titre: String(f.get("titre") ?? ""),
          description: String(f.get("description") ?? ""),
          appareil: String(f.get("appareil")),
          contenu: String(f.get("contenu")),
          couleur: String(f.get("couleur")),
          prixFcfa: Number(f.get("prix")),
        }),
      });
      if (r.ok) form.reset();
      return r.ok ? { ton: "ok", texte: "Modèle créé. Dépose maintenant son paquet ZIP." } : { ton: "erreur", texte: message(r.corps, "Création impossible.") };
    });
  }

  function paquet(id: string, fichier: File | undefined) {
    if (!fichier) return;
    if (fichier.size > MAX_PAQUET) return setRetour({ ton: "erreur", texte: "Paquet trop gros : 4 Mo au plus. Réduis la taille des images." });
    void agir(async () => {
      const r = await appeler(`/api/admin/modeles/${id}/paquet`, { method: "POST", headers: { "content-type": "application/zip" }, body: fichier });
      if (!r.ok) return { ton: "erreur", texte: message(r.corps, "Paquet refusé.") };
      const b = r.corps.bilan as { demo: boolean; vierge: boolean; guide: boolean; apercus: number; ignores: string[] };
      const ign = b.ignores.length ? ` Ignorés : ${b.ignores.join(", ")}.` : "";
      return { ton: "ok", texte: `Paquet reçu : démo ${coche(b.demo)} · vierge ${coche(b.vierge)} · guide ${coche(b.guide)} · ${b.apercus} aperçu(s).${ign}` };
    });
  }

  function modifier(e: FormEvent<HTMLFormElement>, m: ModeleAdmin) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    void agir(async () => {
      const r = await appeler(`/api/admin/modeles/${m.id}`, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          titre: String(f.get("titre") ?? ""),
          description: String(f.get("description") ?? ""),
          appareil: String(f.get("appareil")),
          contenu: String(f.get("contenu")),
          couleur: String(f.get("couleur")),
          prixFcfa: Number(f.get("prix")),
        }),
      });
      if (r.ok) setEdition(null);
      return r.ok ? { ton: "ok", texte: "Modifications enregistrées." } : { ton: "erreur", texte: message(r.corps, "Modification impossible.") };
    });
  }

  function publier(m: ModeleAdmin, valeur: boolean) {
    void agir(async () => {
      const r = await appeler(`/api/admin/modeles/${m.id}`, { method: "PATCH", headers: { "content-type": "application/json" }, body: JSON.stringify({ publie: valeur }) });
      return r.ok ? { ton: "ok", texte: valeur ? "Modèle publié : il est visible dans le catalogue." : "Modèle retiré du catalogue." } : { ton: "erreur", texte: message(r.corps, "Action impossible.") };
    });
  }

  function supprimer(m: ModeleAdmin) {
    if (!window.confirm(`Supprimer « ${m.titre} » et ses fichiers ?`)) return;
    void agir(async () => {
      const r = await appeler(`/api/admin/modeles/${m.id}`, { method: "DELETE" });
      return r.ok ? { ton: "ok", texte: "Modèle supprimé." } : { ton: "erreur", texte: message(r.corps, "Suppression impossible.") };
    });
  }

  return (
    <>
      {retour ? <p className="avis" data-ton={retour.ton} role="status">{retour.texte}</p> : null}

      <h2>Nouveau modèle</h2>
      <form onSubmit={creer}>
        <label htmlFor="titre">Titre<span className="aide">Exemple : Budget petite entreprise, pastel, ordinateur</span></label>
        <input id="titre" name="titre" type="text" required minLength={3} maxLength={80} />
        <label htmlFor="description">Description (facultatif) <span className="aide">Premier paragraphe = accroche. « ## » pour un titre, « • » pour une puce.</span></label>
        <textarea id="description" name="description" maxLength={4000} rows={10} />
        <div className="trois">
          <div><label htmlFor="appareil">Appareil</label><select id="appareil" name="appareil">{APPAREILS.map((a) => <option key={a} value={a}>{LIBELLE_APPAREIL[a]}</option>)}</select></div>
          <div><label htmlFor="contenu">Contenu</label><select id="contenu" name="contenu" defaultValue="complet">{CONTENUS.map((a) => <option key={a} value={a}>{LIBELLE_CONTENU[a]}</option>)}</select></div>
          <div><label htmlFor="couleur">Couleur</label><select id="couleur" name="couleur">{COULEURS.map((a) => <option key={a} value={a}>{LIBELLE_COULEUR[a]}</option>)}</select></div>
        </div>
        <label htmlFor="prix">Prix (FCFA)</label>
        <input id="prix" name="prix" type="number" required min={500} max={200000} step={100} defaultValue={5000} />
        <div className="actions"><button type="submit" className="btn" disabled={occupe}>Créer le modèle</button></div>
      </form>

      <h2>Vos modèles</h2>
      {modeles.length === 0 ? <p className="chapo">Aucun modèle pour l&apos;instant.</p> : null}
      {modeles.map((m) => (
        <article key={m.id} className="carte" style={{ marginBottom: 16 }}>
          <b>{m.titre}</b>
          <span className="petit">{LIBELLE_APPAREIL[m.appareil]} · {LIBELLE_CONTENU[m.contenu]} · {LIBELLE_COULEUR[m.couleur]} · {m.prixFcfa.toLocaleString("fr-FR")} FCFA · {m.publie ? "Publié" : "Brouillon"}</span>
          <span className="petit">
            démo {coche(m.fichiers.demo)} · vierge {coche(m.fichiers.vierge)} · guide {coche(m.fichiers.guide)} · {m.fichiers.apercus} aperçu(s)
          </span>
          {m.manques.length > 0 ? <span className="petit">Il manque : {m.manques.join(", ")}.</span> : null}
          {m.description ? <span className="petit">{m.description.split(/\n\s*\n/)[0]}</span> : null}
          {edition === m.id ? (
            <form onSubmit={(e) => modifier(e, m)}>
              <label htmlFor={`t-${m.id}`}>Titre</label>
              <input id={`t-${m.id}`} name="titre" type="text" required minLength={3} maxLength={80} defaultValue={m.titre} />
              <label htmlFor={`d-${m.id}`}>Description</label>
              <textarea id={`d-${m.id}`} name="description" maxLength={4000} rows={10} defaultValue={m.description} />
              <div className="trois">
                <div><label htmlFor={`a-${m.id}`}>Appareil</label><select id={`a-${m.id}`} name="appareil" defaultValue={m.appareil}>{APPAREILS.map((a) => <option key={a} value={a}>{LIBELLE_APPAREIL[a]}</option>)}</select></div>
                <div><label htmlFor={`c-${m.id}`}>Contenu</label><select id={`c-${m.id}`} name="contenu" defaultValue={m.contenu}>{CONTENUS.map((a) => <option key={a} value={a}>{LIBELLE_CONTENU[a]}</option>)}</select></div>
                <div><label htmlFor={`k-${m.id}`}>Couleur</label><select id={`k-${m.id}`} name="couleur" defaultValue={m.couleur}>{COULEURS.map((a) => <option key={a} value={a}>{LIBELLE_COULEUR[a]}</option>)}</select></div>
              </div>
              <label htmlFor={`p-${m.id}`}>Prix (FCFA)</label>
              <input id={`p-${m.id}`} name="prix" type="number" required min={500} max={200000} step={100} defaultValue={m.prixFcfa} />
              <div className="actions">
                <button type="submit" className="btn" disabled={occupe}>Enregistrer</button>
                <button type="button" className="lien" disabled={occupe} onClick={() => setEdition(null)}>Annuler</button>
              </div>
            </form>
          ) : null}
          <label htmlFor={`z-${m.id}`}>Paquet ZIP<span className="aide">demo.xlsx, vierge.xlsx, guide.pdf, apercu-01-Synthese.png, apercu-02-Ventes.png… (4 Mo au plus)</span></label>
          <input id={`z-${m.id}`} type="file" accept=".zip,application/zip" disabled={occupe} onChange={(e) => { paquet(m.id, e.target.files?.[0]); e.target.value = ""; }} />
          <div className="actions">
            {m.publie ? (
              <button type="button" className="btn fantome" disabled={occupe} onClick={() => publier(m, false)}>Retirer du catalogue</button>
            ) : (
              <button type="button" className="btn" disabled={occupe || m.manques.length > 0} onClick={() => publier(m, true)}>Publier</button>
            )}
            <button type="button" className="lien" disabled={occupe} onClick={() => setEdition(edition === m.id ? null : m.id)}>Modifier</button>
            <button type="button" className="lien" disabled={occupe} onClick={() => supprimer(m)}>Supprimer</button>
          </div>
        </article>
      ))}
    </>
  );
}
