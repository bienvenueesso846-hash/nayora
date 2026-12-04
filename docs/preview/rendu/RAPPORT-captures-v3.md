# Captures du flipbook — build v3 (nayora-eight.vercel.app/v/mfa5p7h97p85)

Date : 2026-12-03, session Chromium headless (Electron/Xvfb) + CDP, fenêtre native 1600×1000,
URL chargée : https://nayora-eight.vercel.app/v/mfa5p7h97p85?v=3

## Résultat

| Fichier | Dimensions | État |
|---|---|---|
| reader-01-couverture.png | 1600 × 1000 | produit (nouveau build) |
| reader-02-editorial.png | — | NON produit |
| reader-03-indicateurs.png | — | NON produit |
| reader-04-selection.png | — | NON produit |
| reader-05-contact.png | — | NON produit |

Les anciennes captures du build précédent (08:25) ont été déplacées dans `_ancien-build-0825/`
pour ne pas être confondues avec le nouveau build.

## Blocage observé

Dès la première rotation de page (clic sur la zone de page ou flèche →), la session de rendu se fige :
- `Runtime.evaluate` ne répond plus,
- `Page.captureScreenshot` renvoie `{"code":-32603,"message":"Internal error"}` ou expire,
- `Page.startScreencast` ne délivre plus aucune frame (1 seule frame, celle d'avant la rotation),
- `Input.dispatchMouseEvent` échoue ensuite (`Internal error`).

Impossible donc de capturer les pages 2 à 5 dans cet environnement. À vérifier dans un navigateur
réel avant de conclure à un gel côté publication.

## Constats sur l'état 1/5 (couverture)

- Fond des pages : ivoire `rgb(252, 250, 246)` (#FCFAF6), texte encre foncée — plus de fond noir.
- Chevauchement titre / chapô : corrigé. Le titre « Maison Truffaut — Le Magazine, Édition 01 »
  (4 lignes) est suivi du chapô « Une sélection resserrée, présentée avec le soin qu'elle mérite. »
  qui commence sous la dernière ligne, sans superposition.
- Filet doré + kicker « MAGAZINE » en haut, titre noir, chapô gris, rail bas « MAISON TRUFFAUT » + « 01 ».
- Pied de page : boutons « ← Précédent » et « Suivant → » à y = 1198 px, indicateur « 1 / 5 » ;
  hauteur du document 1242 px → non visibles sans défilement en 1600×1000.
- Erreurs console : aucune sur la page de la publication avant le gel.
