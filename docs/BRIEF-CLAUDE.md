# Brief de collaboration — NAYORA

> Document destiné à un assistant externe (Claude). Il décrit l'état réel de la plateforme au moment de sa rédaction, sans complaisance : ce qui fonctionne, ce qui est une maquette, ce qui manque. Objectif : que tu puisses proposer des extensions **sans casser** ce qui tient déjà.

---

## 1. Le produit, en une page

**NAYORA** transforme ce qu'un professionnel possède déjà (un texte, des photos, des chiffres) en documents prêts à diffuser : flyer, affiche, page de vente, carrousel, magazine, catalogue, brochure, menu, rapport, tableau de bord.

**Marché visé** : Afrique de l'Ouest francophone, Côte d'Ivoire en premier. Clients : restaurants, boutiques, agents immobiliers, écoles, associations, agences et imprimeurs.

**Ce qui différencie** : le client ne compose pas, il décrit. Le moteur compose, et **un contrôle typographique automatique vérifie chaque page** avant livraison (aucun texte coupé, aucun bloc superposé, sommaire exact). C'est le seul moyen de promettre « prêt à imprimer » sans mentir.

**Modèle économique** : paiement unique, pas d'abonnement (culture du paiement en Afrique de l'Ouest : pas de prélèvement automatique sur mobile money). Deux packs :

| Pack | Prix | Crédits |
|---|---|---|
| Pro | 2 500 FCFA | 2 créations |
| Business | 5 000 FCFA | 3 créations |

Décision non tranchée : passer Business à 5 crédits et ajouter un pack agence (25 000 FCFA/mois, marque blanche) réservé aux imprimeurs et agences.

**Objectif annoncé** : 80 M FCFA en 8 mois. À 5 000 FCFA de panier moyen, cela suppose ~2 000 ventes par mois en régime de croisière — soit environ 65 à 95 commandes par jour selon le mix.

**Paiement** : FedaPay (compte live disponible), mobile money (Orange, MTN, Moov, Wave). **Non branché dans le code à ce jour.**

---

## 2. État réel — ce qui tourne

| Élément | État | Où |
|---|---|---|
| Page d'accueil publique | **En production** | https://nayora-eight.vercel.app |
| Lecteur feuilletable public | **En production** | `/v/[publicId]` |
| Moteur éditorial magazine | **En production**, 13 pages, 0 erreur de contrôle | `src/modules/project/domain/editorial/` |
| Catalogue | **En production**, 7 pages | idem |
| Carte (menu) | **En production**, 4 pages | idem |
| Éditeur canvas (Fabric 5.3) | Fonctionnel, usage interne | `/[orgSlug]/projets/[id]/editeur` |
| Export PDF | Fonctionnel (assemblage d'images A4 300 dpi) | script de rendu |
| Analyse de document par IA | Fonctionnel (Groq) | `src/modules/ai/` |
| Multi-location + RLS PostgreSQL | Fonctionnel | `prisma/rls*.sql`, `src/lib/db/` |
| Stockage d'images (Sharp + WebP + blurhash) | Fonctionnel | `src/lib/images/`, `src/storage` |
| Tests | **184 au vert** | `tests/unit/` |

**Trois documents sur dix sont réellement produits par le moteur** : magazine, catalogue, carte. Les sept autres existent **uniquement comme visuels** sur la page d'accueil (flyer, affiche, brochure, rapport, carrousel, page de vente, tableau de bord) — composés à la main, pas générés. C'est assumé temporairement, pas acceptable durablement.

---

## 3. Stack et architecture

- **Next.js 14.2** (App Router), React 18.3, TypeScript 5.7 strict, `noUncheckedIndexedAccess` activé.
- **Prisma 6.19** + PostgreSQL (Supabase, eu-west-3), 28 modèles.
- **Fabric.js 5.3** pour le canvas, **page-flip** pour le feuilletage, **Sharp** pour les images, **Zod** pour les contrats, **Vitest** pour les tests.
- **Tailwind** présent mais la page d'accueil utilise un CSS scopé pour maîtriser la typographie.

**Architecture DDD modulaire**, imposée par `eslint-plugin-boundaries` :

```
presentation → application → domain ← infrastructure
```

Le dossier `domain/` n'importe **ni Next, ni React, ni Prisma**. C'est une contrainte dure : elle rend le moteur testable sans base ni navigateur.

Modules : `ai`, `brand`, `editor`, `identity`, `project`.

**Multi-location à deux barrières** :
1. Extension Prisma Client (`$extends`) qui injecte `organizationId` ;
2. RLS PostgreSQL via `set_config('app.current_org_id', …, true)` par transaction.

Le contexte est porté par `AsyncLocalStorage` (`src/lib/db/tenant-context.ts`), jamais par un paramètre oublié quelque part.

---

## 4. Le moteur éditorial — le cœur du produit

### Principe non négociable

**Le LLM produit du contenu, jamais de la géométrie.** Un modèle qui place un titre à `x = -400` produit une page cassée impossible à corriger automatiquement. Le moteur de layout décide de la forme ; le modèle écrit le texte.

### Fichiers

| Fichier | Rôle |
|---|---|
| `editorial/grid.ts` | Grille à 12 colonnes, gouttière, ligne de base, marges proportionnelles (7,8 %, plancher 180 px à 300 dpi) |
| `editorial/type-system.ts` | Rôles typographiques : `display`, `chapter`, `deck`, `body`, `small`, `quote`, `kicker`, `folio`, `heading`. Georgia pour la voix, Inter pour l'information, Courier pour les repères |
| `editorial/blocks.ts` | Couverture, sommaire, colophon, repères de page, emplacement d'image |
| `editorial/editorial-pages.ts` | Édito, dossier, page de données, portfolio, entretien |
| `editorial/issue.ts` | Assemblage en deux passes : le corps d'abord, la pagination ensuite, le sommaire en dernier |
| `editorial/catalog.ts` | Catalogue : sommaire, rayons en grille, fiche produit |
| `editorial/menu.ts` | Carte : services numérotés, prix sur colonne unique |
| `editorial/lint.ts` | **Contrôle typographique** — voir ci-dessous |

### Le contrôle typographique (le vrai actif)

Exécuté en test **et** à la création d'un projet. Une édition qui échoue n'est pas publiée silencieusement. Neuf règles :

1. **Débordement** — aucun objet ne sort du format.
2. **Recouvrement** — aucun bloc de texte n'en recouvre un autre.
3. **Filet** — un trait fin (hauteur < 10 px) ne traverse jamais un texte.
4. **Cadre** — aucun texte à l'intérieur d'un cadre d'image (il se retrouverait sur la photo).
5. **Marge** — le texte ne colle jamais au bord.
6. **Mesure** — pas plus de 82 caractères par ligne.
7. **Hiérarchie** — aucun niveau ne se glisse entre le corps et le chapô.
8. **Remplissage** — une page de contenu dont la moitié basse est vide est signalée.
9. **Sommaire** — chaque entrée doit renvoyer à une page qui porte réellement le titre annoncé.

Ce contrôle a refusé **mes propres pages six fois** pendant la construction. C'est le meilleur indicateur de sa valeur.

### Mesure des textes

`estimateTextLayout()` fait un retour à la ligne glouton à partir d'un ratio par famille (Georgia 0,66 em, Inter 0,60, Courier 0,62) et d'un plancher d'interligne à 1,15. **Ces ratios sont volontairement prudents** : la police réellement installée sur la machine du client est souvent un repli système plus large que Georgia. Sous-estimer la hauteur d'un bloc casse une page ; la surestimer ne coûte que du blanc.

---

## 5. Page d'accueil — état

Une seule page longue, mobile d'abord, dix sections : accroche (deux colonnes, document réel à droite), bandeau de trois promesses, défilé animé de quatre documents, mur des dix preuves, liste des dix livrables, deux plans, quatre étapes, six métiers, quatre objections, pied de page.

Animation **sans aucune bibliothèque** : un IntersectionObserver pour la révélation en cascade, du CSS 3D pour le défilé, des keyframes pour l'arrivée de la couverture. `prefers-reduced-motion` coupe le mouvement et conserve le contenu.

Poids : dix vignettes WebP (720 et 360 px) pour **moins de 130 Ko au total**.

Fichiers : `src/app/page.tsx`, `src/components/landing/Reveal.tsx`, `src/components/landing/Showcase.tsx`, visuels dans `public/preuves/`.

---

## 6. Ce qui n'existe pas encore

Classé par priorité réelle, pas par envie.

### Bloquant pour vendre

1. **`/creer`** — le formulaire de brief (type de document, contenu, chiffres, photos, couleurs, lien). Rien ne le remplace aujourd'hui.
2. **`/resultat/[id]`** — aperçu **filigrané** (page 1 nette, le reste à 30 % d'opacité), puis paiement, puis déblocage.
3. **Paiement FedaPay** — commande, webhook idempotent, vérification serveur, reçu, échecs, expiration.
4. **Crédits** — registre de consommation par compte, remboursable, auditable.
5. **`/mes-documents`** — liste plate (date, type, miniature, ouvrir, modifier). Pas un tableau de bord.

### Les sept types de documents manquants

| Type | Ce qu'il faut construire |
|---|---|
| Affiche | Grammaire A3/A2, hiérarchie lisible à trois mètres |
| Flyer | Grammaire A5, deux panneaux |
| Brochure | Trois volets, contenu découpé par service |
| Rapport | Texte long découpé, tableaux, graphiques depuis les chiffres fournis |
| Carrousel | Format écran 4:5 puis 9:16, export PNG / PDF / animé |
| Page de vente | **Surface web**, pas un PDF : bouton, formulaire, lien, galerie |
| Tableau de bord | **Surface web** : ventes, commandes, panier, courbe |

### Manques transverses

- **Export Word** (éditable) — demandé dans le pack Business.
- **Filigrane** et filigrane de déblocage.
- **PDF prêt imprimeur** : fonds perdus, traits de coupe, contrôle de noir.
- **Génération d'images** : aujourd'hui les cadres sont vides et annoncés (« VISUEL 01 »). C'est honnête, ce n'est pas vendeur.
- **Couverture identique entre types** : magazine, catalogue et carte partagent le même dispositif (fond encre, bande dorée, titre à gauche). Côte à côte, ça se voit. Il faut **un dispositif par type**.
- **Unicité mesurée** : aucune métrique ne prouve aujourd'hui que deux contenus différents produisent deux structures différentes.

---

## 7. Décisions ouvertes (à trancher avant de coder)

1. **Crédits** : 2 et 3 aujourd'hui annoncés ; 5 pour Business et un pack agence ? Ne pas coder avant la décision — c'est le modèle de données.
2. **PDF dans les deux packs ?** Recommandation : oui. Ce qui se paie, c'est le lien, l'éditable et le volume.
3. **« Une création » = un document livré**, retouches libres 30 jours. Sinon un client épuise un crédit en renommant un fichier.
4. **Abonnement** : écarté (culture du paiement), remplacé par des **packs de crédits sans expiration**.
5. **Images** : photos du client + jeu sous licence. Pas de génération en v1 (coût, droits).
6. **Six écrans maximum** côté client : `/`, `/creer`, `/resultat/[id]`, `/mes-documents`, `/v/[publicId]`, `/compte`. Le slug d'organisation ne doit jamais apparaître dans une URL client.

---

## 8. Ce qu'on attend de toi

Pas de réécriture : des extensions chirurgicales, dans les invariants.

1. **Proposer l'architecture des quatre écrans manquants** (`/creer`, `/resultat`, `/mes-documents`, `/compte`) en respectant DDD et les conventions ci-dessous.
2. **Concevoir le modèle de crédits et de commandes** (Prisma) compatible avec l'existant : ne rien casser des 28 modèles, ajouter ce qui manque.
3. **Proposer la grammaire des sept types manquants**, en réutilisant `grid.ts`, `type-system.ts` et `blocks.ts` — pas de duplication de la logique de grille.
4. **Proposer un dispositif de couverture distinct par type**, sans casser le contrôle typographique.
5. **Challenger** : si une de nos décisions te paraît fausse (prix, crédits, promesse), dis-le avec un argument chiffré. On préfère un désaccord documenté à une validation polie.

---

## 9. Conventions à respecter

- **Français** pour l'interface, les messages d'erreur, les commentaires de code et les commits.
- **Zéro `any`**. TypeScript strict, `noUncheckedIndexedAccess` : les accès de tableau se gardent.
- **Le domaine reste pur** : aucun import de Next, React ou Prisma dans `domain/`.
- **Aucune géométrie produite par un modèle de langage.**
- **Toute nouvelle page passe le contrôle typographique** avant d'être livrable.
- **Pas de dépendance d'animation** : CSS + un IntersectionObserver suffisent.
- **Commentaires explicatifs, pas décoratifs** : expliquer *pourquoi*, surtout quand le code corrige un défaut constaté en production.

---

## 10. Comment vérifier ton travail

```bash
npx tsc --noEmit          # types
npx next lint             # conventions
npx vitest run            # 184 tests
npx next build            # build de production
```

Le contrôle typographique tourne dans les tests. Si tu ajoutes un type de document, **ajoute son test de non-régression** : zéro erreur sur le format cible, et au moins un cas volontairement cassé qui doit être refusé.

---

## 11. Pièges déjà rencontrés — ne les refais pas

| Piège | Symptôme | Règle |
|---|---|---|
| Pool `connection_limit=1` (PgBouncer) | Requête parallèle dans une transaction = timeout après 10 s (P2024) | Le client global ne s'utilise **jamais** à l'intérieur d'une transaction : passer le client `db` |
| `loadFromJSON` de Fabric | Efface la couleur de fond → page noire en JPEG | Réappliquer `setBackgroundColor` **après** le chargement |
| RLS `ENABLE` seul | Le propriétaire des tables n'est pas filtré | `FORCE ROW LEVEL SECURITY` nécessaire, mais alors le client de migration doit être `BYPASSRLS` |
| Prisma sous RLS | Sélectionner une relation **requise** dont la ligne est masquée fait paniquer le moteur (`Option::unwrap()`) | Ne jamais sélectionner une relation requise depuis le lecteur public |
| Mesure des polices | Georgia absente sur la machine → texte plus large → chevauchement | Ratios prudents, et toujours ancrer le bloc suivant sur une position fixe, pas sur la hauteur du précédent |
| `vercel --prod` | Fichier de 221 Mo (vidage mémoire) → « File size limit exceeded » | `.vercelignore` exclut `.next`, `docs`, `core` |
| URL Git avec jeton | Le jeton finit dans `.git/config` | Pousser avec l'URL en mémoire, jamais en remote permanent |
| Webhook de paiement | Rejoué = document offert | Idempotence par référence de commande, vérification serveur obligatoire |

---

## 12. Résumé pour aller vite

- Le moteur et le contrôle typographique **tiennent** : ne les contourne pas, étends-les.
- La page d'accueil **existe et est animée** : c'est la vitrine, pas le produit.
- Les sept autres types de documents sont des **visuels**, pas des fonctionnalités.
- Il manque **quatre écrans et un paiement** avant de pouvoir encaisser un franc.
- Le prochain chantier utile n'est pas esthétique : c'est `/creer` → `/resultat` → paiement.
