import { Anneau, Barres, Carrousel, Courbe, Flyer, Magazine, Rapport, Tableau, Telephone } from "./art";
import { MotionRoot } from "./MotionRoot";
import { ETAPES, METIERS, PLANS, QUESTIONS, VENTE_OUVERTE } from "./data";
import { CSS } from "./styles";

const rangA = [
  <Flyer key="a" ton="emeraude" sur="Samedi 20 h" titre="Nuit du Highlife" pied="Lomé · Entrée libre" />,
  <Magazine key="b" ton="creme" nom="ATELIER" titre="Les mains qui font la ville" />,
  <Carrousel key="c" ton="nuit" titre="Vos ventes méritent une courbe" />,
  <Flyer key="d" ton="corail" sur="Nouveau" titre="Jus frais pressés" pied="Livraison à domicile" />,
  <Rapport key="e" ton="creme" titre="Bilan annuel" />,
  <Magazine key="f" ton="prune" nom="ÉCLAT" titre="La beauté au naturel" />,
];
const rangB = [
  <Magazine key="a" ton="nuit" nom="HORIZON" titre="Habiter demain" />,
  <Flyer key="b" ton="or" sur="Ouverture" titre="Maison Kente" pied="Mode et accessoires" />,
  <Rapport key="c" ton="emeraude" titre="Coopérative en chiffres" />,
  <Flyer key="d" ton="prune" sur="Inscriptions" titre="École Les Palmiers" pied="Rentrée 2027" />,
  <Carrousel key="e" ton="corail" titre="Trois erreurs qui coûtent cher" />,
  <Magazine key="f" ton="emeraude" nom="TERRE" titre="Saveurs de saison" />,
];

/** La piste est doublée pour boucler sans saut ; la copie est cachée aux lecteurs d'écran. */
function Defile({ items, inverse }: { items: React.ReactNode[]; inverse?: boolean }) {
  return (
    <div className="defile">
      <div className={inverse ? "piste inverse" : "piste"}>
        <div className="serie">{items}</div>
        <div className="serie" aria-hidden="true">{items}</div>
      </div>
    </div>
  );
}

function Mots({ texte, depart = 0 }: { texte: string; depart?: number }) {
  return (
    <>
      {texte.split(" ").map((mot, i) => (
        <span key={i}>
          <span className="mot" style={{ animationDelay: `${(depart + i) * 90}ms` }}>{mot}</span>{" "}
        </span>
      ))}
    </>
  );
}

export function Landing() {
  return (
    <MotionRoot>
      <style dangerouslySetInnerHTML={{ __html: CSS }} />
      <div className="progres" />
      <header className="barre">
        <a className="logo" href="#haut">NAYORA<i>✦</i></a>
        <nav>
          <a href="#creations">Créations</a>
          <a href="#plans">Plans</a>
          <a href="/connexion">Connexion</a>
        </nav>
        <a className="btn petit" href="/inscription">Créer mon compte</a>
      </header>

      <section className="hero" id="haut">
        <div className="halo" aria-hidden="true" />
        <div className="hero-texte">
          <p className="sur">Atelier de création par intelligence artificielle</p>
          <h1>
            <Mots texte="Votre idée entre." />
            <em><Mots texte="Un chef-d'œuvre sort." depart={3} /></em>
          </h1>
          <p className="chapo">Flyers, affiches, magazines, carrousels, pages de vente et brochures : vous décrivez, NAYORA compose.</p>
          <div className="actions">
            <a className="btn" href="/inscription">Commencer maintenant →</a>
            <a className="btn fantome" href="#creations">Voir les créations</a>
          </div>
          <p className="note">Dès 2 500 FCFA · Paiement unique · Sans abonnement</p>
        </div>
        <div className="collage" aria-label="Maquettes de démonstration">
          <div className="p p1"><Magazine ton="creme" nom="NAYORA" titre="L'élégance se compose" /></div>
          <div className="p p2"><Flyer ton="emeraude" sur="Samedi" titre="Grande vente" pied="Lomé" /></div>
          <div className="p p3"><Telephone /></div>
          <div className="p p4 bulle"><Anneau valeur={87} /><small>Exemple</small></div>
          <div className="p p5 bulle large"><Courbe /><small>Courbe de démonstration</small></div>
        </div>
      </section>

      <section className="galerie" id="creations">
        <Defile items={rangA} />
        <Defile items={rangB} inverse />
        <p className="mention">Maquettes de démonstration · marques fictives</p>
      </section>

      <section className="bloc clair">
        <div className="large-max deux" data-reveal>
          <div>
            <p className="sur">Du texte au document</p>
            <h2>24 000 mots. <em>Zéro page ennuyeuse.</em></h2>
            <p className="chapo">Collez votre texte : il devient un document structuré, avec graphiques, histogrammes, diagrammes, schémas et tableaux.</p>
          </div>
          <div className="mutation">
            <div className="brut" aria-hidden="true">{Array.from({ length: 14 }, (_, i) => <i key={i} />)}</div>
            <span className="fleche" aria-hidden="true">→</span>
            <Rapport ton="creme" titre="Votre document, composé" />
          </div>
        </div>
        <div className="large-max graphes">
          <figure data-reveal><div className="cadre"><Courbe /></div><figcaption>Courbes</figcaption></figure>
          <figure data-reveal><div className="cadre"><Barres /></div><figcaption>Histogrammes</figcaption></figure>
          <figure data-reveal><div className="cadre"><Anneau /></div><figcaption>Diagrammes</figcaption></figure>
          <figure data-reveal>
            <div className="cadre schema"><b>Idée</b><span>→</span><b>Plan</b><span>→</span><b>Vente</b></div>
            <figcaption>Schémas</figcaption>
          </figure>
        </div>
      </section>

      <section className="bloc">
        <div className="large-max deux" data-reveal>
          <div>
            <p className="sur">Page de vente</p>
            <h2>Une page qui <em>prend les commandes.</em></h2>
            <ul className="puces">
              <li>Boutons et liens vers votre site</li>
              <li>Formulaire de contact</li>
              <li>Vos produits présentés en catalogue</li>
            </ul>
          </div>
          <div className="centre"><Telephone /></div>
        </div>
        <div className="large-max deux envers" data-reveal>
          <div>
            <p className="sur">Tableau de vente</p>
            <h2>Vos chiffres, <em>enfin lisibles.</em></h2>
            <p className="chapo">Ventes, commandes et panier moyen réunis, à partager par lien ou en document.</p>
          </div>
          <Tableau />
        </div>
      </section>

      <section className="bloc clair" id="plans">
        <div className="large-max">
          <p className="sur centre">Paiement unique</p>
          <h2 className="centre">Deux plans. <em>Aucun abonnement.</em></h2>
          <div className="plans">
            {PLANS.map((plan) => (
              <article key={plan.nom} className={plan.phare ? "plan phare" : "plan"} data-reveal>
                {plan.phare && <span className="ruban">Le plus complet</span>}
                <h3>{plan.nom}</h3>
                <p className="prix">{plan.prix}<small> FCFA</small></p>
                <p className="credits">{plan.credits} crédits <small>({plan.detail})</small></p>
                <ul>{plan.lignes.map((l) => <li key={l}>{l}</li>)}</ul>
                <a className={plan.phare ? "btn" : "btn sombre"} href={`/creer?plan=${plan.nom.toLowerCase()}`}>Choisir {plan.nom}</a>
              </article>
            ))}
          </div>
          {!VENTE_OUVERTE && (
            <p className="avis">Première version : certaines fonctions listées (animations, avatars, liens hébergés, export Word complet) arrivent progressivement.</p>
          )}
        </div>
      </section>

      <section className="bloc">
        <div className="large-max">
          <p className="sur centre">Comment ça marche</p>
          <h2 className="centre">Quatre gestes, <em>c&apos;est tout.</em></h2>
          <ol className="etapes">
            {ETAPES.map(([titre, texte]) => (
              <li key={titre} data-reveal><h3>{titre}</h3><p>{texte}</p></li>
            ))}
          </ol>
        </div>
        <div className="ruban-metiers">
          <Defile items={METIERS.map((m) => <span className="metier" key={m}>{m} ✦</span>)} />
        </div>
        <div className="large-max faq">
          {QUESTIONS.map(([q, r]) => (
            <details key={q}><summary>{q}</summary><p>{r}</p></details>
          ))}
        </div>
      </section>

      <section className="final">
        <div className="halo" aria-hidden="true" />
        <h2 data-reveal>Faites-vous voir <em>en grand.</em></h2>
        <a className="btn" href="/inscription">Créer mon compte →</a>
      </section>

      <footer className="pied">
        <span className="logo">NAYORA<i>✦</i></span>
        <p>Création de documents pour les entreprises d&apos;Afrique de l&apos;Ouest francophone.</p>
      </footer>
    </MotionRoot>
  );
}
