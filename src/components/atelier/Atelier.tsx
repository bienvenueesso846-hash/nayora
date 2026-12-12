"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import type { Brief, Direction } from "@/modules/studio/domain/composition";
import type { Grille } from "@/modules/studio/domain/perception";
import { empreinteGrille, produire, type Production } from "@/modules/studio/application/produire";
import { controler } from "@/modules/studio/domain/qualite";
import { rendre, type Doc } from "@/modules/studio/domain/document";
import { Editeur } from "./Editeur";
import { chargerPhoto, cssPolices, svgAvecPolices, svgVersPng, telecharger, urlSvg, type PhotoChargee } from "./export";
import { CSS } from "./styles";

interface Champs {
  marque: string;
  produit: string;
  prix: string;
  accroche: string;
  etiquettes: string;
  contact: string;
  cta: string;
}

const VIDE: Champs = { marque: "", produit: "", prix: "", accroche: "", etiquettes: "", contact: "", cta: "Commander sur WhatsApp" };
const LIBELLE_GRAVITE: Record<string, string> = { critique: "Critique", erreur: "Erreur", avertissement: "Avertissement", info: "Info" };

function versBrief(c: Champs): { brief: Brief } | { erreur: string } {
  const valeur = Number(c.prix.replace(/[\s.]/g, ""));
  if (!c.marque.trim() || !c.produit.trim() || !c.accroche.trim() || !c.contact.trim()) return { erreur: "Renseigne la marque, le produit, l'accroche et le contact." };
  if (!Number.isInteger(valeur) || valeur <= 0 || valeur > 10_000_000) return { erreur: "Le prix doit être un nombre entier de francs, par exemple 1500." };
  const etiquettes = c.etiquettes.split(",").map((e) => e.trim()).filter(Boolean).slice(0, 3);
  return { brief: { marque: c.marque.trim(), produit: c.produit.trim(), prix: { valeur, devise: "F" }, accroche: c.accroche.trim(), etiquettes, contact: c.contact.trim(), cta: c.cta.trim() || "Commander" } };
}

export function Atelier() {
  const [champs, setChamps] = useState<Champs>(VIDE);
  const [photo, setPhoto] = useState<PhotoChargee | null>(null);
  const [nomPhoto, setNomPhoto] = useState("");
  const [grille, setGrille] = useState<Grille | null>(null);
  const [prod, setProd] = useState<Production | null>(null);
  const [apercus, setApercus] = useState<Record<string, string>>({});
  const [choix, setChoix] = useState<Direction>("commercial");
  const [graine, setGraine] = useState(0);
  const [prixConfirme, setPrixConfirme] = useState("");
  const [occupe, setOccupe] = useState("");
  const [erreur, setErreur] = useState("");
  const [notePolices, setNotePolices] = useState("");
  // Prix présent sur la photo : jamais deviné. « inconnu » bloque l'export tant que le client n'a pas répondu.
  const [prixPhoto, setPrixPhoto] = useState<"inconnu" | "aucun" | "oui">("inconnu");
  const [prixLu, setPrixLu] = useState("");
  const [edites, setEdites] = useState<Partial<Record<Direction, Doc>>>({});
  const [lot, setLot] = useState(0);
  const dernier = useRef(0);

  const courant = useMemo(() => prod?.propositions.find((p) => p.direction === choix) ?? null, [prod, choix]);
  const brief = useMemo(() => versBrief(champs), [champs]);
  const prixAttendu = "brief" in brief ? String(brief.brief.prix.valeur) : "";
  const photoTexte = prixPhoto === "oui" && prixLu.trim() ? [`${prixLu.trim()} F`] : [];
  const docCourant = courant ? edites[courant.direction] ?? courant.doc : null;
  // Contrôle qualité rejoué sur le document tel qu'il est (retouches comprises), avec le prix lu sur la photo.
  const problemes = useMemo(() => {
    if (!courant || !docCourant || !prod || !grille || !("brief" in brief)) return courant?.problemes ?? [];
    return controler(docCourant, prod.analyse, grille, { ...brief.brief, photoTexte });
  }, [courant, docCourant, prod, grille, brief, prixPhoto, prixLu]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    // Polices du site dans la page : l'éditeur affiche alors la même chose que l'export.
    cssPolices().then((css) => {
      const st = document.createElement("style");
      st.textContent = css;
      document.head.appendChild(st);
    }).catch(() => undefined);
  }, []);

  useEffect(() => {
    // Un seul calcul à la fois : le dernier lancé gagne.
    if (!prod) return;
    const id = ++dernier.current;
    (async () => {
      const m: Record<string, string> = {};
      let polices = true;
      for (const p of prod.propositions) {
        try {
          m[p.direction] = urlSvg(await svgAvecPolices(p.svg));
        } catch {
          polices = false;
          m[p.direction] = urlSvg(p.svg);
        }
      }
      if (id !== dernier.current) return;
      setApercus(m);
      setNotePolices(polices ? "" : "Polices du site indisponibles : l'aperçu et l'export utilisent des polices de remplacement, la mise en page peut différer.");
    })();
  }, [prod]);

  function maj(k: keyof Champs, v: string) {
    setChamps((c) => ({ ...c, [k]: v }));
  }

  async function choisirPhoto(f: File | undefined) {
    if (!f) return;
    setErreur("");
    setOccupe("Lecture de la photo…");
    try {
      const p = await chargerPhoto(f);
      setPhoto(p);
      setNomPhoto(f.name);
      setGrille({ ...p.grille, sha: empreinteGrille(p.grille.rgba) });
      setProd(null);
      setApercus({});
    } catch (e) {
      setErreur(e instanceof Error ? e.message : "Photo illisible.");
    } finally {
      setOccupe("");
    }
  }

  function composer(g: number) {
    setErreur("");
    if (!photo || !grille) return setErreur("Ajoute d'abord une photo.");
    if (!("brief" in brief)) return setErreur(brief.erreur);
    setOccupe("Composition en cours…");
    // Laisse le navigateur afficher le message avant le calcul.
    setTimeout(() => {
      try {
        setProd(produire(grille, photo.url, { ...brief.brief, photoTexte }, g));
        setGraine(g);
        setEdites({});
        setLot((n) => n + 1);
        setPrixConfirme("");
      } catch {
        setErreur("La composition a échoué. Essaie une autre photo.");
      } finally {
        setOccupe("");
      }
    }, 30);
  }

  const bloquants = problemes.filter((p) => p.gravite === "critique" || p.gravite === "erreur");
  const prixOk = prixConfirme.replace(/\s/g, "") === prixAttendu && prixAttendu !== "";
  const verifPrixFaite = prixPhoto === "aucun" || (prixPhoto === "oui" && /^\d[\d\s]*$/.test(prixLu.trim()));
  const peutExporter = !!courant && bloquants.length === 0 && prixOk && verifPrixFaite;

  async function exporter(format: "png" | "svg" | "json") {
    if (!courant) return;
    setErreur("");
    setOccupe("Export en cours…");
    try {
      const base = `nayora-${courant.direction}`;
      const doc = docCourant ?? courant.doc;
      if (format === "json") return telecharger(JSON.stringify(doc, null, 1), `${base}.json`, "application/json");
      const brut = rendre(doc, { [grille?.sha ?? ""]: photo?.url ?? "" });
      const svg = await svgAvecPolices(brut).catch(() => brut);
      if (format === "svg") return telecharger(svg, `${base}.svg`, "image/svg+xml");
      telecharger(await svgVersPng(svg, doc.canvas.w, doc.canvas.h), `${base}.png`, "image/png");
    } catch {
      setErreur("Export impossible sur ce navigateur. Essaie le format SVG ou un autre navigateur.");
    } finally {
      setOccupe("");
    }
  }

  return (
    <main className="atelier">
      <style>{CSS}</style>
      <a className="retour" href="/">NAYORA</a>
      <h1>Atelier de création</h1>
      <p className="intro">Ta photo reste entière et fidèle. Trois directions différentes, un contrôle qualité visible, des éléments modifiables un par un. Rien n'est envoyé : tout se calcule dans ton navigateur.</p>

      <fieldset>
        <legend>1. La photo du produit</legend>
        <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void choisirPhoto(e.target.files?.[0])} />
        {nomPhoto && grille && <p className="note">{nomPhoto} — {grille.iw}×{grille.ih} px</p>}
      </fieldset>

      <fieldset>
        <legend>2. Les informations</legend>
        <div className="grille">
          <label>Marque<input value={champs.marque} onChange={(e) => maj("marque", e.target.value)} maxLength={40} /></label>
          <label>Produit<input value={champs.produit} onChange={(e) => maj("produit", e.target.value)} maxLength={60} /></label>
          <label>Prix en F (nombre)<input inputMode="numeric" value={champs.prix} onChange={(e) => maj("prix", e.target.value)} maxLength={9} /></label>
          <label>Contact<input value={champs.contact} onChange={(e) => maj("contact", e.target.value)} maxLength={40} /></label>
        </div>
        <label>Accroche<input value={champs.accroche} onChange={(e) => maj("accroche", e.target.value)} maxLength={80} /></label>
        <label>Atouts (séparés par des virgules, 3 maximum)<input value={champs.etiquettes} onChange={(e) => maj("etiquettes", e.target.value)} maxLength={120} /></label>
        <label>Bouton d'action<input value={champs.cta} onChange={(e) => maj("cta", e.target.value)} maxLength={40} /></label>
      </fieldset>

      <button className="principal" disabled={!!occupe} onClick={() => composer(0)}>{prod ? "Recomposer avec ces informations" : "Créer les trois propositions"}</button>
      {occupe && <p className="note" role="status">{occupe}</p>}
      {erreur && <p className="erreur" role="alert">{erreur}</p>}

      {prod && (
        <section>
          <h2>3. Choisis une direction</h2>
          {notePolices && <p className="avertissement">{notePolices}</p>}
          <div className="trois">
            {prod.propositions.map((p) => (
              <button key={p.direction} aria-pressed={p.direction === choix} onClick={() => setChoix(p.direction)} className="carte">
                {apercus[p.direction] ? <img src={apercus[p.direction]} alt={`Proposition ${p.nom}`} /> : <div className="attente">Mise en page…</div>}
                <strong>{p.nom}</strong>
                <span>{p.livrable ? "Aucune erreur mesurée à la création" : "À corriger avant export"}</span>
              </button>
            ))}
          </div>
          <button className="secondaire" disabled={!!occupe} onClick={() => composer(graine + 1)}>Autre variante des détails</button>

          {courant && (
            <div className="detail">
              <h3>{courant.nom}</h3>
              <ul className="raisons">{courant.justification.map((j) => <li key={j}>{j}</li>)}</ul>

              <h3>Contrôle qualité</h3>
              {problemes.length === 0 ? <p className="ok">Aucune erreur géométrique, typographique ou photographique détectée.</p> : (
                <ul className="problemes">
                  {problemes.map((p, i) => <li key={`${p.code}-${i}`} data-gravite={p.gravite}><b>{LIBELLE_GRAVITE[p.gravite] ?? p.gravite}</b> {p.message}</li>)}
                </ul>
              )}
              <p className="note">Corrections automatiques appliquées : {courant.essais.reduce((n, e) => n + e.corrections.length, 0)}. Ce contrôle mesure des défauts, pas la beauté : regarde le résultat toi-même.</p>
              <p className="note">Perception : {prod.analyse.carte.methode}. {prod.analyse.carte.fiable ? `${prod.analyse.carte.objets.length} objet(s) probable(s) repéré(s).` : "Objets mal délimités sur cette photo : la protection du produit est approximative, vérifie à l'œil."} Zones de peau probables : {prod.analyse.carte.peau.length}.</p>
              {prod.analyse.verdict.length > 0 && <ul className="problemes" aria-label="Lecture de la photo">{prod.analyse.verdict.map((v) => <li key={v} data-gravite="avertissement"><b>Photo</b> {v}</li>)}</ul>}

              <fieldset className="verif-prix">
                <legend>Vérification du prix sur la photo</legend>
                <p className="note">Nous ne lisons pas automatiquement les prix écrits sur une photo : la lecture automatique testée se trompe trop souvent. C'est donc à toi de le déclarer. Aucun prix n'est modifié ni corrigé à ta place.</p>
                <label className="ligne"><input type="radio" name="prixphoto" checked={prixPhoto === "aucun"} onChange={() => setPrixPhoto("aucun")} /> Aucun prix n'est écrit sur ma photo</label>
                <label className="ligne"><input type="radio" name="prixphoto" checked={prixPhoto === "oui"} onChange={() => setPrixPhoto("oui")} /> Un prix est écrit sur ma photo</label>
                {prixPhoto === "oui" && <label>Prix lu sur la photo (en F)<input inputMode="numeric" value={prixLu} onChange={(e) => setPrixLu(e.target.value)} placeholder="ex. 1000" /></label>}
                {prixPhoto === "inconnu" && <p className="erreur">Réponse requise avant l'export.</p>}
                {prixPhoto === "oui" && prixLu.trim() && /^\d[\d\s]*$/.test(prixLu.trim()) && Number(prixLu.replace(/\s/g, "")) !== Number(prixAttendu) && <p className="erreur" role="alert">Ta photo affiche {prixLu} F mais le prix saisi est {prixAttendu} F. Corrige l'un des deux : export bloqué.</p>}
              </fieldset>

              <h3>Retouche</h3>
              {docCourant && photo && <Editeur key={`${courant.direction}-${lot}`} doc={docCourant} photoUrl={photo.url} onChange={(d) => setEdites((e) => ({ ...e, [courant.direction]: d }))} />}

              <label>Confirme le prix affiché (en F) pour débloquer l'export
                <input inputMode="numeric" value={prixConfirme} onChange={(e) => setPrixConfirme(e.target.value)} placeholder={prixAttendu ? `Tape ${prixAttendu} pour confirmer` : "Renseigne d'abord le prix"} />
              </label>
              {prixConfirme && !prixOk && <p className="erreur">Le prix confirmé ne correspond pas au prix des informations ({prixAttendu} F).</p>}

              <div className="exports">
                <button className="principal" disabled={!peutExporter || !!occupe} onClick={() => void exporter("png")}>Télécharger en PNG</button>
                <button className="secondaire" disabled={!peutExporter || !!occupe} onClick={() => void exporter("svg")}>SVG</button>
                <button className="secondaire" disabled={!courant || !!occupe} onClick={() => void exporter("json")}>Document JSON</button>
              </div>
              {bloquants.length > 0 && <p className="erreur">Export bloqué : {bloquants.length} problème(s) à régler. Raccourcis l'accroche ou les atouts puis recompose.</p>}
              {problemes.some((p) => p.code === "RESOLUTION") && <p className="note">La photo est petite pour ce format : une photo plus grande donnera un rendu plus net.</p>}
            </div>
          )}
        </section>
      )}
    </main>
  );
}
