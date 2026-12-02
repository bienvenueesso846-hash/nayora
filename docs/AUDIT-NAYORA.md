# Audit technique NAYORA — état au 2026-02-12

Mesures faites sur le dépôt, pas sur la documentation.

```
src              55 fichiers · 8 719 lignes
tests             8 fichiers · 1 105 lignes · 103 tests verts
modules métier    ai · editor · identity · project   (4 sur 15 attendus)
services qui écrivent en base   4 : generate-cahier, register, register-org, create-project
TODO / FIXME / HACK             0
```

---

## Récapitulatif

| # | Module | Statut | Note | Manque principal |
|---|---|---|---|---|
| 1 | Auth & tenancy | ⚠️ Partiel | 6/10 | OAuth, reset, acceptation d'invitation, RLS inerte |
| 2 | Gestion de projet | ⚠️ Partiel | 4/10 | Suppression, filtres, miniatures |
| 3 | Éditeur Canvas | ✅ Fonctionnel | 6/10 | Panneau propriétés, copier/coller |
| 4 | Gestion des pages | ⚠️ Partiel | 5/10 | Suppression, duplication, miniatures |
| 5 | Assets | ⚠️ Partiel | 3/10 | Renditions, palette, blurhash, médiathèque |
| 6 | Brand kit | ⚠️ Partiel | 3/10 | Jamais appliqué à un projet |
| 7 | Pipeline IA | ✅ Fonctionnel | 6/10 | Word/Excel, graphiques, SSE |
| 8 | Éléments interactifs | ✅ Fonctionnel | 6/10 | Tracking des clics, audio/embed |
| 9 | Flipbook | ✅ Fonctionnel | 6/10 | Plein écran, miniatures latérales |
| 10 | Publication | ⚠️ Partiel | 5/10 | Mot de passe non appliqué, copie du lien |
| 11 | Analytics | ⚠️ Partiel | 3/10 | Aucun tableau de bord |
| 12 | Export PDF | ⚠️ Partiel | 3/10 | CMJN, PNG, worker |
| 13 | Collaboration | ❌ Absent | 1/10 | Tout, sauf les modèles Prisma |
| 14 | Billing | ❌ Absent | 0/10 | Enums seulement |
| 15 | Paramètres & admin | ❌ Absent | 2/10 | API keys, audit, domaine |

---

## Détail par module

### 1. Auth & tenancy — 6/10
**Marche :** credentials (testé en production, cookie `authjs.session-token`), multi-tenant par extension Prisma qui refuse par défaut, `requireOrg` résout l'appartenance par jointure, `notFound()` plutôt que révéler un tenant.
**Manque :** OAuth Google (0 occurrence), mot de passe oublié (0), vérification d'email (colonne jamais lue), acceptation d'invitation (aucune route API), RBAC appliqué à 2 endroits seulement (`equipe/page.tsx:21`, `api/ai/analyze/route.ts:37`) — les routes projet/canvas/assets ne vérifient que l'appartenance, pas le rôle.
**RLS :** politiques écrites sur 20 tables, `FORCE` désarmé → **protection effective nulle** ; `asTenant()` ne pose pas `app.current_org_id` sur 15 sites.
**Effort :** 4 j (dont 2 pour le refactor `withTenant`).

### 2. Gestion de projet — 4/10
**Marche :** création (7 types), liste, slug.
**Manque :** suppression (aucune fonction), filtres, miniatures, recherche. Le type est stocké mais **n'influence aucune mise en page** : « Magazine » = une page A4 blanche.
**Effort :** 1,5 j.

### 3. Éditeur Canvas — 6/10
**Marche :** Fabric 5.3, ajout texte / rectangle / cercle / filet / image, drag, resize, rotation native, magnétisme avec guides, zoom ancré, pan, undo/redo (30 niveaux, coalescence 600 ms), autosave `PATCH /canvas` (testé 200, conflit 409), calques avec ordre et sélection, éléments interactifs.
**Manque :** panneau de propriétés par objet (couleur, police, taille, alignement) — l'inspecteur ne règle que la page ; copier/coller (0 occurrence) ; édition inline dépend du double-clic natif de Fabric, sans UI dédiée ; pas de duplication d'objet.
**Effort :** 3 j.

### 4. Pages — 5/10
**Marche :** ajout (`addPage`), réordonnancement (`movePage` + `planReorder` testé), navigation, largeur/hauteur/DPI/fond par page.
**Manque :** aucune fonction `removePage`/`deletePage` trouvée ; pas de duplication ; pas de miniatures.
**Effort :** 1 j.

### 5. Assets — 3/10
**Marche :** upload multipart, Sharp → WebP qualité 86, 2400 px max, checksum SHA-256, stockage Supabase (testé : upload 1,8 s, URL publique 200 `image/webp`), `cache-control: immutable`.
**Manque :** renditions multiples (0), AVIF (mention marginale), palette (0), blurhash (0), médiathèque (0) — aucune grille, aucune recherche, aucun partage entre projets.
**Effort :** 4 j.

### 6. Brand kit — 3/10
**Marche :** page `/marque`, modèle `BrandKit` complet (couleurs, polices, logos, CMYK).
**Manque :** jamais lu par le générateur de cahier ni par l'éditeur (0 référence dans `modules/ai` et `modules/project`). Les couleurs de l'interface sont codées en dur (`#C6A15B`).
**Effort :** 2 j.

### 7. Pipeline IA — 6/10
**Marche :** extraction PDF (`unpdf`), appel LLM compatible OpenAI, JSON validé par Zod avec reprise unique, coûts tracés, mise en page déterministe, 6 pages produites en 5,6 s sur la prod (0,002528 $).
**Manque :** Word (mammoth) et Excel (xlsx) absents ; `recharts` installé mais jamais utilisé — aucune génération de graphique ; pas de SSE ; pas de file BullMQ active (`bullmq` en dépendance, aucun worker).
**Effort :** 4 j.

### 8. Éléments interactifs — 6/10
**Marche :** QR (image réelle `/api/qr/{id}`), bouton WhatsApp (`wa.me`), lien, vidéo — créables, éditable, persistés, rendus (vérifié : `wa.me/33612345678` et QR dans le HTML public).
**Manque :** tracking des clics (aucun événement `CTA_CLICK` émis), audio et embed absents de la palette d'insertion.
**Effort :** 1,5 j.

### 9. Flipbook — 6/10
**Marche :** StPageFlip réel, navigation clavier, mode portrait mobile, `usePortrait`, rendu JPEG, overlays.
**Manque :** plein écran (0), miniatures latérales (2 mentions seulement, pas de panneau), profondeur de préchargement.
**Effort :** 2 j.

### 10. Publication — 5/10
**Marche :** `publicId` unique, visibilité, QR automatique, SEO (`seoTitle`, `seoDescription`, OpenGraph), réclamation de marque à la diffusion.
**Manque :** **mot de passe non vérifié par le lecteur** (`passwordHash` en base, aucune lecture dans `v/[publicId]/page.tsx`) — une publication `PASSWORD` serait lisible par quiconque a le lien ; pas de copie du lien presse-papiers ; pas de lien profond vers une page.
**Effort :** 1,5 j.

### 11. Analytics — 3/10
**Marche :** ingestion (`POST /api/analytics` → 204), `visitorHash` salé quotidiennement, aucune IP stockée, détection de robots.
**Manque :** aucun tableau de bord (0 fichier), pas de temps par page ni de taux de complétion, pas de purge à 24 mois.
**Effort :** 3 j.

### 12. Export PDF — 3/10
**Marche :** `client-export.ts` → Fabric `StaticCanvas` → JPEG → `pdf-lib`, dimensions physiques exactes (595×842 pt).
**Manque :** **RVB rastérisé uniquement** — pas de CMJN, pas de fonds perdus, pas de vectoriel, donc inutilisable pour l'impression professionnelle ; aucun PNG ; aucun worker ; aucun suivi.
**Effort :** 4 j pour un vrai export print.

### 13. Collaboration — 1/10
Modèles `Comment`, `Notification`, `ProjectVersion` présents. Aucune route API, aucun composant, aucune restauration de version.

### 14. Billing — 0/10
`Subscription`, `UsageRecord`, `Plan` en base. Aucun Stripe, aucun quota, aucun webhook.

### 15. Paramètres & admin — 2/10
Profil et équipe partiels. Aucune API key, `AuditLog` jamais écrit, `customDomain` présent en base mais inexploité.

---

## Code des trois modules critiques

**Canvas** (`src/components/editor/CanvasStage.tsx:154`) — vrai code, pas un placeholder :

```ts
const canvas = new fabric.Canvas(element, {
  preserveObjectStacking: true, selection: true,
  backgroundColor: "#FCFAF6", enableRetinaScaling: true,
});
```

**IA** (`src/modules/ai/domain/cahier-layout.ts:487`) — le modèle ne produit jamais de géométrie :

```ts
export function buildCahierPages(spec: CahierSpec, options: { brand: string; targetPages: number }): CahierPage[]
```

**Flipbook** (`src/components/reader/Flipbook.tsx`) — 7 occurrences de `page-flip`, instance réelle, pas d'import mort.

## TODO / FIXME

`grep -rn "TODO|FIXME|HACK|XXX"` sur `src` :

```
aucun
```

Ce n'est pas une bonne nouvelle en soi : cela signifie que les manques ne sont pas signalés dans le code. Un `TODO` est une dette assumée ; son absence ici veut dire que la dette est invisible pour qui reprend le projet.

---

## Diagnostic global — 54/100

| Critère | Note | Justification |
|---|---|---|
| Fonctionnalités | 12/30 | 4 modules métier sur 15, chemins de lecture/écriture réels mais étroits |
| Qualité du code | 15/20 | DDD respecté, typage strict, Zod aux frontières, 0 TODO, commentaires utiles |
| Robustesse | 9/20 | 103 tests unitaires mais aucun test d'intégration ni e2e ; pas de rate limit ; erreurs 500 là où 422 attendrait |
| Performance | 8/15 | Indexes et RLS indexée, cache immutable, mais rendu PDF par page en JPEG, pas de préchargement |
| UX/UI | 10/15 | Direction artistique cohérente, mais aucune galerie de modèles et inspecteur limité |

## Les 5 problèmes les plus critiques

1. **RLS inerte** — `prisma/rls.sql`, `src/lib/auth/session.ts`, `src/lib/db/tenant-context.ts`. Impact : bloquant. 2 j.
2. **Aucun transport email** — mot de passe oublié, vérification, invitations mortes. Impact : bloquant. 3 j.
3. **Mot de passe de publication non appliqué** — `src/app/v/[publicId]/page.tsx`. Impact : majeur (fuite). 0,5 j.
4. **Brand kit et types de projet sans effet** — une page blanche quel que soit le type. Impact : majeur (promesse produit). 2 j.
5. **Export non imprimable** — RVB rastérisé, pas de CMJN ni fonds perdus. Impact : majeur. 4 j.

Second rang : secrets non révoqués, `AuditLog` jamais écrit, aucune limitation de débit, CI qui ne se déclenche plus.

## Les 5 manques face à Canva / Adobe Express

1. Galerie de modèles visuels
2. Médiathèque réutilisable avec recherche
3. Panneau de style par objet (couleur, police, alignement)
4. Collaboration temps réel et commentaires
5. Facturation et quotas

## Plan

**Phase 1 — urgent, 1 semaine.** Refactor `asTenant` → `withTenant` puis réarmer la RLS (2 j) ; appliquer le mot de passe de publication (0,5 j) ; transport email + reset (2 j) ; limiter le débit sur auth/analytics/upload (1 j) ; rotation des secrets (0,25 j).

**Phase 2 — important, 2 semaines.** Galerie de modèles et mise en page par type (4 j) ; brancher le brand kit (2 j) ; panneau de propriétés (3 j) ; médiathèque + renditions (4 j) ; tableau de bord analytics (2 j).

**Phase 3 — confort, 1 mois.** Export CMJN avec worker (5 j) ; Word/Excel et graphiques (4 j) ; plein écran et miniatures flipbook (2 j) ; collaboration et versions (6 j) ; Stripe (5 j).

## Recommandation

**Construire par-dessus, ne pas refactorer.** Les fondations sont saines : frontières de modules respectées, contrat LLM validé, mise en page déterministe, tests unitaires sur le noyau. Le déficit est en **largeur fonctionnelle**, pas en structure. Une réécriture coûterait trois semaines pour retrouver le même socle.

Une seule exception : le refactor `asTenant` → `withTenant`. Il n'est pas cosmétique, c'est le prérequis pour que la seconde barrière d'isolation existe réellement.
