/**
 * Textes et offres de la page d'accueil.
 * Passer VENTE_OUVERTE à true seulement quand paiement ET fonctions listées marchent.
 */
export const VENTE_OUVERTE: boolean = false;

export const PLANS = [
  {
    nom: "Essentiel", prix: "2 500", credits: "300", detail: "250 crédits + 50 offerts", phare: false,
    lignes: [
      "Flyers et affiches",
      "Affiches publicitaires pour toute marque",
      "Page de vente",
      "Magazine (sans lien)",
      "Carrousel en PNG avec images et descriptions",
      "Texte jusqu'à 24 000 mots transformé en document : graphiques, diagrammes, schémas, tableaux, avatars",
    ],
  },
  {
    nom: "Prestige", prix: "5 000", credits: "750", detail: "600 crédits + 150 offerts", phare: true,
    lignes: [
      "Flyers en document feuilletable, en Word ou PDF",
      "Carrousel ultra slim avec courbes et schémas, en PNG et PDF, animé si possible",
      "Page de vente avec boutons, liens, formulaire de contact et catalogue produits",
      "Magazine haut de gamme avec lien, PDF et Word",
      "Tableau de vente intelligent, en lien ou en document",
      "Brochures sur mesure selon votre activité",
      "Texte jusqu'à 24 000 mots transformé en document illustré",
      "Affiches publicitaires, animées si possible",
    ],
  },
] as const;

export const ETAPES = [
  ["Créez votre compte", "Quelques secondes suffisent."],
  ["Choisissez votre plan", "Les créations disponibles s'affichent."],
  ["Donnez vos informations", "Votre métier, votre message, vos photos, vos chiffres."],
  ["Payez et recevez", "Paiement mobile money, puis ouverture automatique du résultat."],
] as const;

export const METIERS = [
  "Restaurants", "Boutiques", "Salons de coiffure", "Immobilier", "Écoles", "Associations",
  "Agences", "Imprimeurs", "Événementiel", "Mode", "Cosmétique", "Transport",
] as const;

export const QUESTIONS = [
  ["Est-ce un abonnement ?", "Non. Le paiement est unique : 2 500 FCFA pour 2 créations, 5 000 FCFA pour 3 créations. Une fois vos créations utilisées, vous payez à nouveau seulement si vous le souhaitez."],
  ["Quand est-ce que je paie ?", "Après avoir donné vos informations. Le paiement ouvre l'accès au résultat."],
  ["Les exemples de cette page sont-ils de vrais clients ?", "Non. Ce sont des maquettes de démonstration, avec des marques et des chiffres fictifs."],
  ["Faut-il savoir faire du design ?", "Non. Vous décrivez votre besoin, la mise en page est composée pour vous."],
] as const;
