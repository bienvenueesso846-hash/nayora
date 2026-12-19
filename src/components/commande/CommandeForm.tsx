"use client";

import { useRef, useState, type ChangeEvent } from "react";
import { PRODUITS, type Champ, type ProduitId } from "@/modules/prestation/domain/catalogue";
import { formaterTaille, MAX_CLIENT, MAX_FICHIERS_CLIENT } from "@/modules/prestation/domain/fichiers";
import type { Brief } from "@/modules/prestation/domain/brief";
import { CSS } from "./styles";
import { envoyerFichier } from "./upload";

export interface FichierLigne {
  readonly id: string;
  readonly nom: string;
  readonly taille: number;
}

export interface Props {
  readonly produit: ProduitId;
  readonly prestation: { readonly id: string; readonly brief: Brief; readonly prixFcfa: number; readonly fichiers: readonly FichierLigne[] } | null;
  readonly paiementOuvert: boolean;
}

interface Envoi {
  readonly cle: string;
  readonly file: File;
  progres: number;
}

const fcfa = (n: number) => `${n.toLocaleString("fr-FR")} FCFA`;

async function lireMessage(res: Response, defaut: string): Promise<{ message: string; details: string[] }> {
  const j = (await res.json().catch(() => null)) as { message?: string; details?: string[] } | null;
  return { message: j?.message ?? defaut, details: j?.details ?? [] };
}

export function CommandeForm({ produit, prestation, paiementOuvert }: Props) {
  const p = PRODUITS[produit];
  const [id, setId] = useState<string | null>(prestation?.id ?? null);
  const [marque, setMarque] = useState(prestation?.brief.marque ?? "");
  const [description, setDescription] = useState(prestation?.brief.description ?? "");
  const [whatsapp, setWhatsapp] = useState(prestation?.brief.whatsapp ?? "");
  const [lien, setLien] = useState(prestation?.brief.lien ?? "");
  const [champs, setChamps] = useState<Record<string, string>>({ ...(prestation?.brief.champs ?? {}) });
  const [fichiers, setFichiers] = useState<FichierLigne[]>([...(prestation?.fichiers ?? [])]);
  const [envois, setEnvois] = useState<Envoi[]>([]);
  const [occupe, setOccupe] = useState(false);
  const [erreurs, setErreurs] = useState<string[]>([]);
  const [info, setInfo] = useState<string | null>(null);
  const entree = useRef<HTMLInputElement>(null);
  const [assistant, setAssistant] = useState<{ questions: string[]; complet: boolean; ia: boolean; indisponible: boolean } | null>(null);
  const [reponse, setReponse] = useState("");
  const prix = prestation?.prixFcfa ?? p.prixFcfa;
  const champsProduit: readonly Champ[] = p.champs;

  const brief = (): Brief => ({ marque, description, whatsapp, lien, champs });

  function choisir(e: ChangeEvent<HTMLInputElement>) {
    const nouveaux = Array.from(e.target.files ?? []);
    e.target.value = "";
    const errs: string[] = [];
    const retenus: Envoi[] = [];
    for (const file of nouveaux) {
      if (file.size > MAX_CLIENT) errs.push(`« ${file.name} » dépasse ${formaterTaille(MAX_CLIENT)}.`);
      else if (fichiers.length + envois.length + retenus.length >= MAX_FICHIERS_CLIENT) {
        errs.push(`Dix fichiers au maximum.`);
        break;
      } else retenus.push({ cle: `${file.name}-${file.size}-${file.lastModified}`, file, progres: 0 });
    }
    setErreurs(errs);
    setEnvois((l) => [...l, ...retenus]);
  }

  /** Enregistre la demande puis envoie les fichiers en attente. Renvoie l'identifiant de la commande. */
  async function enregistrer(): Promise<string | null> {
    let cible = id;
    if (!cible) {
      const res = await fetch("/api/prestations", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ produit, brief: brief() }) });
      if (!res.ok) {
        setErreurs([(await lireMessage(res, "Enregistrement impossible.")).message]);
        return null;
      }
      cible = ((await res.json()) as { id: string }).id;
      setId(cible);
    } else {
      const res = await fetch(`/api/prestations/${cible}`, { method: "PUT", headers: { "content-type": "application/json" }, body: JSON.stringify({ brief: brief() }) });
      if (!res.ok) {
        setErreurs([(await lireMessage(res, "Enregistrement impossible.")).message]);
        return null;
      }
    }
    const echecs: string[] = [];
    for (const e of envois) {
      const r = await envoyerFichier(cible, "client", e.file, (fraction) =>
        setEnvois((l) => l.map((x) => (x.cle === e.cle ? { ...x, progres: fraction } : x))),
      );
      if (r.ok) {
        setFichiers((l) => [...l, { id: r.id, nom: e.file.name, taille: e.file.size }]);
        setEnvois((l) => l.filter((x) => x.cle !== e.cle));
      } else echecs.push(`« ${e.file.name} » : ${r.message}`);
    }
    if (echecs.length) {
      setErreurs(echecs);
      return null;
    }
    return cible;
  }

  async function retirer(f: FichierLigne) {
    if (!id) return;
    const res = await fetch(`/api/prestations/${id}/fichiers/${f.id}`, { method: "DELETE" });
    if (res.ok) setFichiers((l) => l.filter((x) => x.id !== f.id));
    else setErreurs([(await lireMessage(res, "Suppression impossible.")).message]);
  }

  async function sauvegarder() {
    setOccupe(true);
    setErreurs([]);
    setInfo(null);
    try {
      const cible = await enregistrer();
      if (cible) window.location.assign(`/commandes/${cible}`);
    } finally {
      setOccupe(false);
    }
  }

  /** Enregistre la demande, puis demande à l'assistant ce qui manque. Il ne crée rien : il pose des questions. */
  async function verifier(avecReponse: boolean) {
    setOccupe(true);
    setErreurs([]);
    setInfo(null);
    try {
      const cible = await enregistrer();
      if (!cible) return;
      const res = await fetch(`/api/prestations/${cible}/assistant`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify(avecReponse ? { reponse } : {}),
      });
      const j = (await res.json().catch(() => null)) as { message?: string; questions?: string[]; complet?: boolean; ia?: boolean; indisponible?: boolean } | null;
      if (!res.ok || !j) {
        setErreurs([j?.message ?? "L'assistant est momentanément indisponible."]);
        return;
      }
      setAssistant({ questions: j.questions ?? [], complet: Boolean(j.complet), ia: Boolean(j.ia), indisponible: Boolean(j.indisponible) });
      if (avecReponse) setReponse("");
    } finally {
      setOccupe(false);
    }
  }

  async function payer() {
    setOccupe(true);
    setErreurs([]);
    setInfo(null);
    try {
      const cible = await enregistrer();
      if (!cible) return;
      const s = await fetch(`/api/prestations/${cible}/soumettre`, { method: "POST" });
      if (!s.ok) {
        const m = await lireMessage(s, "La demande est incomplète.");
        setErreurs(m.details.length ? m.details : [m.message]);
        return;
      }
      if (!paiementOuvert) {
        setInfo("Votre demande est enregistrée. Le paiement n'est pas encore ouvert : nous vous préviendrons dès qu'il le sera.");
        window.location.assign(`/commandes/${cible}`);
        return;
      }
      const r = await fetch(`/api/prestations/${cible}/payer`, { method: "POST" });
      const j = (await r.json().catch(() => null)) as { url?: string; message?: string } | null;
      if (!r.ok || !j?.url) {
        setErreurs([j?.message ?? "Le paiement est momentanément indisponible."]);
        return;
      }
      window.location.assign(j.url);
    } finally {
      setOccupe(false);
    }
  }

  return (
    <div>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <label htmlFor="marque">Nom de votre marque ou activité</label>
      <input id="marque" type="text" value={marque} onChange={(e) => setMarque(e.target.value)} maxLength={120} autoComplete="organization" />

      <label htmlFor="description">
        Décrivez votre besoin
        <span className="aide">Ce que vous vendez ou annoncez, à qui, dans quel but. Plus c&apos;est précis, plus le résultat vous ressemble.</span>
      </label>
      <textarea id="description" value={description} onChange={(e) => setDescription(e.target.value)} />

      {champsProduit.map((c) => (
        <div key={c.id}>
          <label htmlFor={`c-${c.id}`}>
            {c.libelle}
            {c.requis ? "" : " (facultatif)"}
            {c.aide ? <span className="aide">{c.aide}</span> : null}
          </label>
          {c.long ? (
            <textarea id={`c-${c.id}`} value={champs[c.id] ?? ""} onChange={(e) => setChamps((m) => ({ ...m, [c.id]: e.target.value }))} />
          ) : (
            <input id={`c-${c.id}`} type="text" value={champs[c.id] ?? ""} onChange={(e) => setChamps((m) => ({ ...m, [c.id]: e.target.value }))} />
          )}
        </div>
      ))}

      <label htmlFor="whatsapp">Votre numéro WhatsApp (facultatif)<span className="aide">Pour vous joindre si une précision est nécessaire.</span></label>
      <input id="whatsapp" type="tel" value={whatsapp} onChange={(e) => setWhatsapp(e.target.value)} autoComplete="tel" />

      <label htmlFor="lien">Lien de votre page ou boutique (facultatif)</label>
      <input id="lien" type="url" value={lien} onChange={(e) => setLien(e.target.value)} placeholder="https://" />

      <label htmlFor="fichiers">Photos, logo, textes à joindre (facultatif)<span className="aide">Images, PDF, Word, Excel, texte ou ZIP, {formaterTaille(MAX_CLIENT)} au maximum chacun, dix fichiers au plus.</span></label>
      <input ref={entree} id="fichiers" type="file" multiple accept="image/*,.pdf,.doc,.docx,.xls,.xlsx,.txt,.zip" onChange={choisir} />
      <ul className="fichiers">
        {fichiers.map((f) => (
          <li key={f.id}>
            <span>{f.nom} · {formaterTaille(f.taille)}</span>
            <button type="button" className="lien" onClick={() => retirer(f)}>Retirer</button>
          </li>
        ))}
        {envois.map((e) => (
          <li key={e.cle}>
            <span>{e.file.name} · {formaterTaille(e.file.size)}{e.progres > 0 ? ` · ${Math.round(e.progres * 100)} %` : " · à envoyer"}</span>
            <button type="button" className="lien" disabled={occupe} onClick={() => setEnvois((l) => l.filter((x) => x.cle !== e.cle))}>Retirer</button>
          </li>
        ))}
      </ul>

      <div role="alert">{erreurs.map((m) => <p className="avis" data-ton="erreur" key={m}>{m}</p>)}</div>
      {info ? <p className="avis" role="status" data-ton="attente">{info}</p> : null}

      {assistant ? (
        <section className="avis" role="status" aria-live="polite" data-ton={assistant.complet ? "ok" : "attente"}>
          {assistant.complet ? (
            <p>Votre demande est claire, rien ne manque. Vous pouvez la valider.</p>
          ) : (
            <>
              <p><strong>L&apos;assistant a besoin de précisions :</strong></p>
              <ul>{assistant.questions.map((q) => <li key={q}>{q}</li>)}</ul>
              {assistant.ia ? (
                <>
                  <label htmlFor="reponse">Votre réponse</label>
                  <textarea id="reponse" value={reponse} onChange={(e) => setReponse(e.target.value)} />
                  <div className="actions"><button type="button" className="btn fantome" disabled={occupe || !reponse.trim()} onClick={() => verifier(true)}>Envoyer ma réponse</button></div>
                </>
              ) : (
                <p className="petit">Complétez les champs ci-dessus, puis relancez la vérification.</p>
              )}
            </>
          )}
          {assistant.indisponible ? <p className="petit">La vérification avancée est indisponible pour le moment ; votre demande peut être envoyée telle quelle.</p> : null}
        </section>
      ) : null}

      <p className="petit">Prix : <span className="prix">{fcfa(prix)}</span> · vous recevez : {p.livrable}</p>
      <div className="actions">
        <button type="button" className="btn" disabled={occupe} onClick={payer}>{occupe ? "Un instant…" : paiementOuvert ? `Valider et payer ${fcfa(prix)}` : "Valider ma demande"}</button>
        <button type="button" className="btn fantome" disabled={occupe} onClick={() => verifier(false)}>Vérifier ma demande</button>
        <button type="button" className="btn fantome" disabled={occupe} onClick={sauvegarder}>Enregistrer et continuer plus tard</button>
      </div>
    </div>
  );
}
