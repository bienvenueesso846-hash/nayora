# NAYORA — Audit du schéma v0 → v1

Schéma v0 : 25 modèles, syntaxiquement valide, **sémantiquement dangereux en production**.
Schéma v1 : 27 modèles, validé par `prisma validate` et `prisma migrate diff` (DDL complet généré).

Chaque point ci-dessous est un défaut réel, pas une préférence de style. La colonne
« conséquence » décrit ce qui casse concrètement, en production, sans test unitaire pour le voir.

---

## A. Défauts critiques (perte de données, facturation, sécurité)

### 1. Une publication pointait vers le projet *mutable*
`Publication.projectId → Project`. Un client publie un lien, puis l'équipe continue d'éditer :
**le document déjà diffusé change sous les yeux du lecteur**, et les analytics mélangent deux contenus.

→ `Publication.versionId → ProjectVersion` (`onDelete: Restrict`). Publier = épingler un snapshot
immuable. Republier = nouvelle version + nouveau pointeur, l'ancien lien reste reproductible.

### 2. Un export pouvait mélanger deux états du document
`ExportJob.projectId` seulement : entre le lancement du job et le rendu de la page 7, un éditeur
peut sauvegarder. Le PDF print sort avec deux mises en page différentes.

→ `ExportJob.versionId` obligatoire + `pageRange` dans `preset` + `ExportStatus.EXPIRED`.

### 3. `UsageRecord.quantity` en `Int` débordait à 2,1 Go
Un compteur `storage.bytes` franchit 2 147 483 647 octets en quelques semaines. `Int` PostgreSQL
déborde alors **silencieusement** en négatif : le client voit un quota négatif, la facturation casse.

→ `BigInt`. Idem `AssetRendition.byteSize` et `ExportJob.byteSize` (une rendition vidéo 4K dépasse
largement 2 Go). `BigInt` reste le type correct pour tout octet.

### 4. Aucune idempotence sur les jobs IA
Un retry réseau sur `POST /api/analyses`, ou un redémarrage de worker, rejouait l'analyse :
**double appel LLM, double coût, deux projets générés**.

→ `AiJob.idempotencyKey @unique`, `bullJobId @unique`, `attempts`/`maxAttempts`,
`lockedAt`/`heartbeatAt` (détection de worker mort), `priority`.

### 5. `DocumentAnalysis` ne savait pas d'où venait un cahier
Impossible de répondre à « cette page 3 a-t-elle été générée par l'IA ou écrite à la main ? »
ni de refacturer une analyse.

→ `generatedVersionId → ProjectVersion`, `promptVersion`, `inputHash` (cache : un fichier identique
ne repaie pas l'analyse), `providerRequestId`, `confidence`, `durationMs`, `errorCode`.

---

## B. Défauts majeurs (fonctionnalité inutilisable)

### 6. Réinviter un collaborateur était impossible
`@@unique([organizationId, email])` sur `Invitation` : après une invitation révoquée ou expirée,
toute nouvelle invitation sur le même email violait la contrainte.

→ Contrainte supprimée, remplacée par un **index partiel** PostgreSQL
`WHERE status = 'PENDING'` (`prisma/constraints.sql`). L'historique est conservé, l'unicité
« une seule invitation en attente » est garantie par la base.

### 7. Les emails étaient sensibles à la casse
`String @unique` : `Jean@Client.fr` et `jean@client.fr` créaient **deux comptes, deux organisations**,
et le client « perdait » ses projets en changeant de clavier.

→ `@db.Citext` (extension `citext`). L'unicité devient réellement insensible à la casse.

### 8. Aucune déduplication des assets
Le même logo uploadé 40 fois = 40 objets stockés, 40× le quota, 40 renditions.

→ `@@unique([organizationId, checksum])` (sha256, nullable). Un upload identique réutilise l'asset.

### 9. Le rôle `REVIEWER` n'avait aucun objet
Le RBAC prévoyait un validateur, mais aucun modèle ne portait d'annotation : le rôle ne pouvait
strictement rien faire.

→ Modèle `Comment` (fil de discussion, `anchor` normalisé, statut OPEN/RESOLVED/WONTFIX,
`resolvedById`). `Project.approvedById` + `approvedAt` tracent la validation.

### 10. Le canvas annonçait Fabric 6 alors que la stack impose Fabric 5.3
`canvasJson` par défaut : `{"version":"6.0"}`. Un scene graph sérialisé en 6.x relu par 5.3
casse silencieusement les objets (propriétés renommées, `clipPath`).

→ Défaut `5.3.0` + colonne `canvasSchemaVersion` distincte de la version applicative, pour migrer
les canvas au fil des montées de version **sans casser les projets existants**.

### 11. Rien ne décrivait le pliage du cahier
Le mode « livre » (couverture seule, intérieur en double page) était impossible à rendre :
aucune page ne savait qu'elle était une couverture.

→ `Page.role` (`COVER`, `INSIDE_COVER`, `CONTENT`, `SPREAD`, `BACK_COVER`).

---

## C. Défauts de robustesse

### 12. `Page.orientation` en `String`
Valeurs libres (`"portrait"`, `"Portrait"`, `"P"`) → comparaisons qui échouent silencieusement.

→ Enum `PageOrientation`.

### 13. Les URLs de stockage étaient persistées en base
`Organization.logoUrl`, `Project.thumbnailUrl`, `BrandKit.guidelinesUrl` : changer de domaine CDN
ou de bucket cassait tous les enregistrements historique.

→ Clés d'objet (`logoKey`, `thumbnailKey`, `guidelinesKey`), résolues en URL signée à la lecture.

### 14. Aucune donnée de facturation sur l'organisation
Ni `billingEmail`, ni `vatNumber`, ni adresse, ni devise : impossible d'émettre une facture
conforme (mention TVA intracommunautaire, adresse de facturation).

→ Ajoutés, plus `country`/`currency`/`timezone` et `storageUsedBytes`.

### 15. `Organization.plan` et `Subscription` se contredisaient
Le plan vivait à deux endroits sans règle de vérité : le gating lisait l'un, Stripe écrivait l'autre.

→ `Subscription.plan` est la **vérité** ; `Organization.plan` est un cache explicitement documenté,
écrit uniquement par le module billing.

### 16. Métriques de lecture faussées par les bots
`AnalyticsSession` ne stockait que `device` : les crawlers, aperçus Slack/WhatsApp et préchargements
gonflaient les vues de 20 à 40 %.

→ `isBot`, `browser`, `os`, `language`, `userAgent`, `entryPageId`/`exitPageId`.

### 17. `AuditLog` impossible à corréler avec les logs applicatifs
Un incident à 14 h 32 ne pouvait pas être relié à sa trace OpenTelemetry.

→ `requestId`.

### 18. Index manquants sur les requêtes réelles
- `pages(projectId, role)` — sommaire du cahier
- `page_elements(kind)` / `targetPageId` — liens internes, boutons WhatsApp
- `analytics_events(pageId, occurredAt)` — « quelle page retient le lecteur ? »
- `analytics_events(occurredAt)` — purge/partition par rétention
- `ai_jobs(status, priority, createdAt)` — ordonnancement de la file
- `sessions(expires)` — purge des sessions

### 19. Ordre des pages sans garantie en base
`position Int` non unique : deux pages pouvaient porter le même index après un conflit d'autosave.
Mais un `@@unique` classique provoque des **deadlocks** sur les permutations (la contrainte est
vérifiée ligne par ligne pendant la transaction).

→ Contrainte `UNIQUE (project_id, position) DEFERRABLE INITIALLY DEFERRED`
(`prisma/constraints.sql`) : vérifiée au **commit**, donc les permutations en transaction passent,
et les doublons restent impossibles.

### 20. Passkeys impossibles sans migration
Auth.js v5 exige un modèle `Authenticator` pour WebAuthn. Absent du schéma v0 : ajouter la
biométrie en production aurait imposé une migration sur une table d'authentification.

→ Modèle `Authenticator` ajouté dès maintenant.

---

## Corrections complémentaires (non numérotées)

| Ajout | Raison |
|---|---|
| `CommentStatus`, `ExportStatus.CANCELLED/EXPIRED`, `SubscriptionStatus.INCOMPLETE` | États réels du cycle de vie, absents des enums v0 |
| `Project.language` | Le pipeline IA doit connaître la langue de sortie |
| `Page.notes` | Consignes imprimeur, hors rendu |
| `PageElement.opacity/visible/alt` | Accessibilité + rendu fidèle |
| `Asset.tags` | Recherche dans la médiathèque |
| `QrCode.label` | Un client a 40 QR codes, il doit les nommer |
| `ApiKey.createdById/lastUsedIp` | Révocation et forensique |
| `Membership.isBilling` | Distinguer le contact facturation du rôle |
| `BrandKit.colors` documenté en CMYK | Le print exige la conversion dès la source |
| Index partiel `brand_kits(organizationId) WHERE isDefault` | Un seul kit par défaut, garanti par la base |

---

## Vérifications exécutées

```
prisma validate                 → valid 🚀
prisma migrate diff --from-empty --to-schema-datamodel --script
                                → 1 022 lignes de DDL, 27 CREATE TABLE,
                                  extensions citext + pg_trgm incluses
```

Aucune de ces corrections n'est cosmétique : chacune ferme un chemin de perte de données,
de double facturation ou de fuite inter-tenant.
