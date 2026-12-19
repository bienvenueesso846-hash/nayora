/**
 * Catalogue des prestations vendues sur le site.
 *
 * Le client choisit un produit, décrit son besoin et paie ; les produits sont
 * fabriqués à la main par le propriétaire du site, jamais par l'IA.
 *
 * ⚠ Les prix ci-dessous sont des valeurs de départ à confirmer par le propriétaire :
 * c'est ici, et seulement ici, qu'on les règle. Le prix est copié dans chaque commande
 * au moment où elle est créée : changer ce fichier ne touche pas aux commandes en cours.
 */

export interface Champ {
  readonly id: string;
  readonly libelle: string;
  readonly aide?: string;
  readonly requis: boolean;
  /** Zone de texte longue plutôt qu'une ligne. */
  readonly long?: boolean;
}

export interface Produit {
  readonly nom: string;
  readonly resume: string;
  readonly prixFcfa: number;
  /** Ce que le client télécharge à la fin. */
  readonly livrable: string;
  readonly champs: readonly Champ[];
  /** Retiré du catalogue : plus commandable, mais les commandes existantes restent lisibles. */
  readonly archive?: true;
}

export const PRODUITS = {
  affiche: {
    nom: "Affiche",
    resume: "Une affiche pour annoncer, vendre ou inviter.",
    prixFcfa: 2500,
    livrable: "Image PNG prête à publier",
    champs: [
      { id: "texte", libelle: "Textes exacts à faire figurer", aide: "Titre, prix, dates, contacts : écrivez-les tels qu'ils doivent apparaître.", requis: true, long: true },
      { id: "style", libelle: "Ambiance, couleurs ou exemples qui vous plaisent", requis: false, long: true },
    ],
  },
  flyer: {
    nom: "Flyer",
    resume: "Un flyer à diffuser en ligne ou à imprimer.",
    prixFcfa: 3000,
    livrable: "PNG et PDF",
    champs: [
      { id: "texte", libelle: "Textes exacts à faire figurer", aide: "Titre, offre, prix, adresse, contacts.", requis: true, long: true },
      { id: "usage", libelle: "Diffusion en ligne, impression, ou les deux ?", requis: true },
      { id: "style", libelle: "Ambiance, couleurs ou exemples qui vous plaisent", requis: false, long: true },
    ],
  },
  publicite: {
    nom: "Affiche publicitaire",
    resume: "Une publicité autour de votre produit pour les réseaux sociaux.",
    prixFcfa: 3500,
    livrable: "Image PNG prête à publier",
    champs: [
      { id: "produit", libelle: "Produit ou service à mettre en avant", requis: true },
      { id: "offre", libelle: "Prix et offre éventuelle", aide: "Exemple : 12 000 FCFA, livraison offerte jusqu'au 31.", requis: true },
      { id: "cible", libelle: "À qui s'adresse la publicité ?", requis: false },
    ],
  },
  video: {
    nom: "Vidéo publicitaire",
    resume: "Une courte vidéo verticale pour présenter votre produit ou votre offre sur les réseaux sociaux.",
    prixFcfa: 10000,
    livrable: "Vidéo MP4 prête à publier",
    champs: [
      { id: "produit", libelle: "Produit, service ou offre à présenter", requis: true, long: true },
      { id: "message", libelle: "Message ou slogan, et textes exacts à afficher", aide: "Prix, dates, contacts : écrivez-les tels qu'ils doivent apparaître.", requis: true, long: true },
      { id: "duree", libelle: "Durée souhaitée", aide: "Exemple : 15 secondes ou 30 secondes.", requis: false },
      { id: "style", libelle: "Ambiance, couleurs, musique ou exemples qui vous plaisent", requis: false, long: true },
    ],
  },
  carrousel: {
    nom: "Carrousel",
    resume: "Une série d'images à faire défiler sur Instagram, Facebook ou LinkedIn.",
    prixFcfa: 5000,
    livrable: "Images PNG et PDF",
    champs: [
      { id: "message", libelle: "Message principal du carrousel", requis: true, long: true },
      { id: "slides", libelle: "Nombre d'images souhaité", requis: false },
      { id: "style", libelle: "Ambiance, couleurs ou exemples qui vous plaisent", requis: false, long: true },
    ],
  },
  pageVente: {
    nom: "Page de vente",
    resume: "Une page qui présente votre offre et pousse à passer commande.",
    prixFcfa: 10000,
    livrable: "Page web (lien ou fichier)",
    champs: [
      { id: "offre", libelle: "Produit ou service vendu, avec son prix", requis: true, long: true },
      { id: "cible", libelle: "À qui s'adresse l'offre ?", requis: true },
      { id: "contacts", libelle: "Boutons ou contacts à afficher", aide: "WhatsApp, téléphone, formulaire, réseaux sociaux…", requis: false },
    ],
  },
  magazine: {
    archive: true,
    nom: "Magazine",
    resume: "Un magazine ou catalogue feuilletable pour votre activité.",
    prixFcfa: 15000,
    livrable: "PDF",
    champs: [
      { id: "theme", libelle: "Thème et contenu du magazine", requis: true, long: true },
      { id: "pages", libelle: "Nombre de pages souhaité", requis: false },
    ],
  },
  document: {
    archive: true,
    nom: "Texte transformé en document",
    resume: "Votre texte mis en page : titres, tableaux, schémas, illustrations.",
    prixFcfa: 7500,
    livrable: "Word et PDF",
    champs: [
      { id: "objectif", libelle: "À quoi servira le document ?", requis: true },
      { id: "texte", libelle: "Votre texte (collez-le ici, ou joignez-le en fichier)", requis: false, long: true },
    ],
  },
  tableauVente: {
    archive: true,
    nom: "Tableau de vente",
    resume: "Un tableau clair de vos produits, prix et chiffres de vente.",
    prixFcfa: 10000,
    livrable: "Lien ou fichier",
    champs: [
      { id: "donnees", libelle: "Produits, prix et chiffres à intégrer", requis: true, long: true },
      { id: "usage", libelle: "Comment l'utiliserez-vous ?", requis: false },
    ],
  },
  brochure: {
    archive: true,
    nom: "Brochure sur mesure",
    resume: "Une brochure adaptée à votre activité.",
    prixFcfa: 15000,
    livrable: "PDF",
    champs: [
      { id: "activite", libelle: "Votre activité et ce que la brochure doit dire", requis: true, long: true },
      { id: "pages", libelle: "Nombre de pages souhaité", requis: false },
    ],
  },
} as const satisfies Record<string, Produit>;

export type ProduitId = keyof typeof PRODUITS;

export function estProduit(id: unknown): id is ProduitId {
  return typeof id === "string" && Object.prototype.hasOwnProperty.call(PRODUITS, id);
}

/** Produits proposés à la vente (les produits archivés n'apparaissent plus). */
export function produitsListe(): { id: ProduitId; produit: Produit }[] {
  return (Object.keys(PRODUITS) as ProduitId[])
    .filter((id) => !(PRODUITS[id] as Produit).archive)
    .map((id) => ({ id, produit: PRODUITS[id] }));
}

/** Peut-on passer une nouvelle commande ? Faux pour un produit inconnu ou archivé. */
export function estCommandable(id: unknown): id is ProduitId {
  return estProduit(id) && !(PRODUITS[id] as Produit).archive;
}
