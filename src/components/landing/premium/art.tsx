/**
 * Maquettes de documents dessinées en HTML/SVG : nettes à toute taille, quelques
 * octets chacune (3G), et animables. Les marques et chiffres sont fictifs.
 */
export type Ton = "or" | "emeraude" | "nuit" | "corail" | "creme" | "prune";

const LIGNE = "0,92 40,78 80,84 120,56 160,62 200,34 240,40 300,8";
const BARRES = [38, 56, 47, 72, 64, 88, 100];

/** Le conteneur mesure sa largeur ; l'intérieur s'y réfère en cqw (un élément ne peut pas se mesurer lui-même). */
function Doc({ classe, children }: { classe: string; children: React.ReactNode }) {
  return (
    <div className={`doc ${classe}`}>
      <div className="d-in">{children}</div>
    </div>
  );
}

export function Courbe() {
  return (
    <svg className="g-courbe" viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true">
      <polygon points={`0,100 ${LIGNE} 300,100`} fill="currentColor" opacity=".14" />
      <polyline points={LIGNE} pathLength={1} fill="none" stroke="currentColor" strokeWidth="3" />
    </svg>
  );
}

export function Barres() {
  return (
    <div className="g-barres" aria-hidden="true">
      {BARRES.map((h, i) => (
        <i key={i} style={{ height: `${h}%`, animationDelay: `${i * 90}ms` }} />
      ))}
    </div>
  );
}

export function Anneau({ valeur = 68 }: { valeur?: number }) {
  return (
    <svg className="g-anneau" viewBox="0 0 42 42" aria-hidden="true">
      <circle cx="21" cy="21" r="16" fill="none" stroke="currentColor" strokeWidth="5" opacity=".18" />
      <circle cx="21" cy="21" r="16" fill="none" stroke="currentColor" strokeWidth="5" pathLength={100}
        strokeDasharray={`${valeur} 100`} transform="rotate(-90 21 21)" />
      <text x="21" y="24" textAnchor="middle" fontSize="8" fill="currentColor">{valeur}%</text>
    </svg>
  );
}

/** Illustration abstraite : tient lieu de photo tant qu'aucune image sous licence n'est fournie. */
export function Scene() {
  return (
    <div className="scene" aria-hidden="true">
      <i /><i /><i />
    </div>
  );
}

export function Flyer({ ton, sur, titre, pied }: { ton: Ton; sur: string; titre: string; pied: string }) {
  return (
    <Doc classe={`t-${ton}`}>
      <span className="d-sur">{sur}</span>
      <Scene />
      <strong className="d-titre">{titre}</strong>
      <span className="d-pied">{pied}</span>
    </Doc>
  );
}

export function Magazine({ ton, nom, titre }: { ton: Ton; nom: string; titre: string }) {
  return (
    <Doc classe={`mag t-${ton}`}>
      <b className="d-mast">{nom}</b>
      <Scene />
      <strong className="d-titre">{titre}</strong>
      <span className="d-lignes" />
    </Doc>
  );
}

export function Carrousel({ ton, titre }: { ton: Ton; titre: string }) {
  return (
    <Doc classe={`t-${ton}`}>
      <span className="d-sur">02 / 08</span>
      <strong className="d-titre">{titre}</strong>
      <div className="d-graphe"><Courbe /></div>
      <span className="d-pied">Glissez →</span>
    </Doc>
  );
}

export function Rapport({ ton, titre }: { ton: Ton; titre: string }) {
  return (
    <Doc classe={`t-${ton}`}>
      <span className="d-sur">Rapport</span>
      <strong className="d-titre">{titre}</strong>
      <span className="d-lignes" />
      <div className="d-graphe"><Barres /></div>
      <div className="d-duo"><Anneau /><span className="d-lignes" /></div>
    </Doc>
  );
}

export function Telephone() {
  return (
    <div className="tel">
      <div className="tel-ecran t-creme">
        <b className="d-mast">Karité Ama</b>
        <Scene />
        <strong className="d-titre">Le soin qui nourrit votre peau</strong>
        <div className="tel-grille"><i /><i /><i /><i /></div>
        <span className="tel-champ">Votre nom</span>
        <span className="tel-champ">Votre numéro</span>
        <span className="tel-bouton">Commander</span>
      </div>
    </div>
  );
}

export function Tableau() {
  return (
    <div className="tableau">
      <div className="tb-tete"><b>Ventes de la semaine</b><span>Exemple</span></div>
      <div className="tb-chiffres">
        <div><small>Ventes</small><strong>482 000 F</strong></div>
        <div><small>Commandes</small><strong>64</strong></div>
        <div><small>Panier moyen</small><strong>7 530 F</strong></div>
      </div>
      <div className="tb-graphe"><Barres /></div>
      <Courbe />
    </div>
  );
}
