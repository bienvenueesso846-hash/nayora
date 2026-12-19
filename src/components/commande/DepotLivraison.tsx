"use client";

import { useState, type ChangeEvent } from "react";
import { MAX_LIVRAISON, formaterTaille } from "@/modules/prestation/domain/fichiers";
import { envoyerFichier } from "./upload";

export interface FichierDepose {
  readonly id: string;
  readonly nom: string;
  readonly taille: number;
}

/** Dépôt des fichiers livrés au client (réservé au propriétaire : le serveur le revérifie). */
export function DepotLivraison({ prestationId, deposes }: { prestationId: string; deposes: readonly FichierDepose[] }) {
  const [liste, setListe] = useState<FichierDepose[]>([...deposes]);
  const [enCours, setEnCours] = useState<{ nom: string; progres: number }[]>([]);
  const [erreurs, setErreurs] = useState<string[]>([]);

  async function choisir(e: ChangeEvent<HTMLInputElement>) {
    const fichiers = Array.from(e.target.files ?? []);
    e.target.value = "";
    setErreurs([]);
    for (const file of fichiers) {
      if (file.size > MAX_LIVRAISON) {
        setErreurs((l) => [...l, `« ${file.name} » dépasse ${formaterTaille(MAX_LIVRAISON)}.`]);
        continue;
      }
      setEnCours((l) => [...l, { nom: file.name, progres: 0 }]);
      const r = await envoyerFichier(prestationId, "livraison", file, (p) => setEnCours((l) => l.map((x) => (x.nom === file.name ? { ...x, progres: p } : x))));
      setEnCours((l) => l.filter((x) => x.nom !== file.name));
      if (r.ok) setListe((l) => [...l, { id: r.id, nom: file.name, taille: file.size }]);
      else setErreurs((l) => [...l, `« ${file.name} » : ${r.message}`]);
    }
  }

  async function retirer(f: FichierDepose) {
    const res = await fetch(`/api/prestations/${prestationId}/fichiers/${f.id}`, { method: "DELETE" });
    if (res.ok) setListe((l) => l.filter((x) => x.id !== f.id));
    else setErreurs((l) => [...l, "Suppression impossible."]);
  }

  return (
    <div>
      <input type="file" multiple onChange={choisir} aria-label="Ajouter des fichiers à livrer" />
      <ul className="fichiers">
        {liste.map((f) => (
          <li key={f.id}>
            <span>{f.nom} · {formaterTaille(f.taille)}</span>
            <button type="button" className="lien" onClick={() => retirer(f)}>Retirer</button>
          </li>
        ))}
        {enCours.map((f) => (
          <li key={f.nom}><span>{f.nom} · envoi {Math.round(f.progres * 100)} %</span></li>
        ))}
      </ul>
      <div role="alert">{erreurs.map((m) => <p className="avis" data-ton="erreur" key={m}>{m}</p>)}</div>
      <p className="petit">{liste.length} fichier(s) déposé(s). Le client ne les voit qu&apos;une fois la commande marquée livrée.</p>
    </div>
  );
}
