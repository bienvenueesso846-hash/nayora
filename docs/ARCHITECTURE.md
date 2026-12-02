# NAYORA — Architecture technique (v0.1)

> Statut : proposition soumise à validation avant implémentation.
> Portée de cette étape : arborescence, frontières de modules, modèle de données.
> Aucun code applicatif n'est généré avant validation.

---

## 1. Vision assimilée

NAYORA n'est pas un éditeur de templates : c'est une **chaîne de fabrication documentaire**
qui va du fichier brut client (PDF/Word/Excel/photos) jusqu'à un objet visuel publié,
feuilletable et mesuré.

Trois moteurs distincts, avec des contraintes techniques très différentes :

| Moteur | Nature du problème | Contrainte dominante |
|---|---|---|
| **Éditeur canvas** | État riche, mutation fréquente, undo/redo | Latence < 16 ms, jamais de perte de travail |
| **Flipbook** | Rendu WebGL + médias + analytics | 60 fps sur mobile milieu de gamme, poids réseau |
| **IA Document→Visual** | Pipeline long, non déterministe, coûteux | Idempotence, traçabilité des coûts, robustesse aux sorties LLM invalides |

Conséquence architecturale n°1 : **ces trois moteurs ne partagent pas le même cycle de vie**.
L'édition est synchrone et locale-first ; l'IA et l'export sont asynchrones (jobs + queue) ;
la lecture publique est un runtime séparé, sans authentification lourde.

Conséquence n°2 : le **document est la source de vérité**, pas le rendu. Le PDF et le flipbook
sont deux projections calculées du même modèle de pages.

---

## 2. Décisions d'architecture (ADR condensés)

### ADR-01 — Monolithe modulaire, pas de microservices
Next.js 14 App Router + modules DDD dans un seul déploiement. Les workers (IA, Sharp, export PDF)
tournent dans un process séparé qui **importe les mêmes modules domaine**.
→ *Pourquoi* : à ce stade, la complexité opérationnelle des microservices coûte plus qu'elle ne rapporte.
Les frontières sont garanties par les règles d'import (ESLint `boundaries`), pas par le réseau.
Extraction ultérieure possible sans réécriture, car les modules communiquent par ports.

### ADR-02 — Le canvas Fabric est un document versionné, pas un état React
`Page.canvasJson` contient le scene graph Fabric sérialisé, **seule source de vérité visuelle**.
React ne détient que l'état d'interface (sélection, zoom, panneaux). On ne « re-render » jamais
le canvas à chaque frappe : le moteur Fabric est piloté impérativement via un contrôleur isolé.
→ *Pourquoi* : un canvas contrôlé par React s'effondre au-delà de ~80 objets.

### ADR-03 — Deux niveaux de persistance pour une page
- `canvasJson` : tout le visuel (formes, texte, images, calques).
- `PageElement` : **uniquement** les zones interactives (lien, WhatsApp, vidéo, audio, QR).
→ *Pourquoi* : les interactions doivent être requêtables et mesurables (taux de clic par CTA),
alors que le visuel n'a aucune valeur analytique relationnelle.

### ADR-04 — Écriture collaborative : autosave optimiste + versions immuables
Sauvegarde par debounce (2,5 s d'inactivité) sur un endpoint dédié, avec `revision` optimiste.
Snapshot complet (`ProjectVersion`) à chaque jalon : publication, import IA, restauration manuelle,
et autosave glissant toutes les N minutes.
→ *Pourquoi* : le undo/redo temps réel vit en mémoire (command stack) ; la base ne stocke que
des points de restauration durables. Pas de CRDT au MVP (Y.js envisageable en phase 2 pour
l'édition multi-curseur).

### ADR-05 — Multi-tenant « shared schema » avec double barrière
`organizationId` sur chaque agrégat + **Prisma Client Extension** qui injecte et vérifie le tenant
sur toute requête + **RLS PostgreSQL** en défense en profondeur.
→ *Pourquoi* : un schéma par tenant est ingérable à 500 clients ; l'isolation par code seul
est une faille qui attend son heure.

### ADR-06 — Stockage abstrait derrière un port `StorageProvider`
Interface unique (`put`, `sign`, `delete`, `copy`) avec deux adaptateurs : **R2** (défaut, egress gratuit)
et **S3** (clients entreprise / contraintes de résidence). Aucun `aws-sdk` importé hors de l'adaptateur.

### ADR-07 — IA : pipeline en étapes, sorties structurées, coût tracé
Découpage : `extract → normalize → summarize → structure → chart-spec → layout`.
Chaque étape est un job idempotent, avec sortie validée par **Zod**. Si le LLM renvoie du JSON
invalide : une seule réparation automatique, sinon `FAILED` avec conservation de l'étape précédente.
Chaque appel écrit `tokenInput/tokenOutput/costUsd` sur `DocumentAnalysis` + `UsageRecord`.

### ADR-08 — Export : moteur de rendu headless côté serveur
Le même scene graph est rendu par `node-canvas` + Fabric headless, puis composé en PDF
(`pdf-lib`/`puppeteer` pour le print). PDF Print = CMJN + 300 DPI + fonds perdus + traits de coupe.
PDF Web = RVB, images AVIF/WebP, liens actifs, < 5 Mo.
→ *Pourquoi* : ne jamais dépendre du navigateur du client pour un fichier d'impression.

---

## 3. Arborescence complète

```
nayora/
├── .env.example
├── .eslintrc.cjs                      # règles d'import : frontières de modules
├── next.config.mjs                    # images remotePatterns (CDN), headers sécurité
├── tailwind.config.ts                 # design tokens NAYORA (couleurs, typo, ombres)
├── tsconfig.json                      # strict: true, noUncheckedIndexedAccess, paths @/*
├── package.json
├── docker-compose.yml                 # postgres, redis, minio (dev)
│
├── prisma/
│   ├── schema.prisma                  # ✅ livré à cette étape
│   ├── migrations/
│   ├── rls.sql                        # policies Row Level Security par organizationId
│   └── seed.ts                        # org démo + brand kit + projet exemple
│
├── src/
│   ├── app/                           # ── couche HTTP / routing uniquement ──
│   │   ├── layout.tsx
│   │   ├── globals.css
│   │   ├── error.tsx
│   │   ├── not-found.tsx
│   │   │
│   │   ├── (marketing)/
│   │   │   ├── layout.tsx
│   │   │   ├── page.tsx                # landing
│   │   │   ├── tarifs/page.tsx
│   │   │   └── exemples/page.tsx       # galerie de flipbooks de démonstration
│   │   │
│   │   ├── (auth)/
│   │   │   ├── layout.tsx
│   │   │   ├── connexion/page.tsx
│   │   │   ├── inscription/page.tsx
│   │   │   └── invitation/[token]/page.tsx
│   │   │
│   │   ├── (studio)/                   # espace authentifié
│   │   │   └── [orgSlug]/
│   │   │       ├── layout.tsx          # résolution tenant + RBAC + nav
│   │   │       ├── page.tsx            # dashboard (activité, quotas IA)
│   │   │       ├── projets/
│   │   │       │   ├── page.tsx
│   │   │       │   ├── nouveau/page.tsx
│   │   │       │   └── [projectId]/
│   │   │       │       ├── layout.tsx          # charge le projet, garde d'accès
│   │   │       │       ├── page.tsx            # vue d'ensemble / pages
│   │   │       │       ├── editeur/page.tsx    # canvas (client-only, dynamic import)
│   │   │       │       ├── ia/page.tsx         # Document → Visual
│   │   │       │       ├── versions/page.tsx   # historique + diff
│   │   │       │       ├── analytics/page.tsx
│   │   │       │       └── publication/page.tsx
│   │   │       ├── marque/page.tsx             # brand kits (couleurs, logos, fonts)
│   │   │       ├── assets/page.tsx             # médiathèque
│   │   │       ├── analyses/
│   │   │       │   ├── page.tsx
│   │   │       │   └── [analysisId]/page.tsx   # résumé exécutif + graphiques
│   │   │       ├── equipe/page.tsx
│   │   │       └── parametres/
│   │   │           ├── page.tsx
│   │   │           ├── equipe/page.tsx
│   │   │           ├── facturation/page.tsx
│   │   │           └── api-keys/page.tsx
│   │   │
│   │   ├── (reader)/                   # runtime public — pas d'auth, ISR/edge
│   │   │   ├── v/[publicId]/
│   │   │   │   ├── page.tsx            # flipbook
│   │   │   │   └── opengraph-image.tsx
│   │   │   └── v/[publicId]/p/[pageId]/page.tsx   # deep link vers une page
│   │   │
│   │   └── api/
│   │       ├── auth/[...nextauth]/route.ts
│   │       ├── uploads/presign/route.ts        # URL présignée R2/S3
│   │       ├── projects/[id]/canvas/route.ts   # PATCH autosave (revision optimiste)
│   │       ├── projects/[id]/export/route.ts
│   │       ├── analyses/route.ts               # POST : lance le pipeline IA
│   │       ├── jobs/[jobId]/stream/route.ts    # SSE progression IA / export
│   │       ├── qr/[shortCode]/route.ts         # redirection + scan tracking
│   │       ├── track/route.ts                  # beacon analytics (sendBeacon)
│   │       └── webhooks/
│   │           ├── stripe/route.ts
│   │           └── storage/route.ts            # événements de traitement asynchrone
│   │
│   ├── modules/                        # ── cœur métier (DDD) ──
│   │   ├── identity/                   # User, Session, providers OAuth
│   │   ├── organization/               # Organization, Membership, Invitation, RBAC
│   │   ├── brand/                      # BrandKit, palettes, polices, détourage logo
│   │   ├── asset/                      # upload, dédup, renditions Sharp, CDN
│   │   ├── project/                    # Project, Page, PageElement, versions
│   │   ├── editor/                     # modèle de scène, commandes, guides, snapping
│   │   ├── flipbook/                   # moteur de feuilletage, modes de lecture
│   │   ├── ai/                         # pipeline document → cahier
│   │   ├── chart/                      # specs de graphiques → Recharts
│   │   ├── export/                     # PDF print / web / PNG
│   │   ├── publication/                # liens privés, mots de passe, lecteur
│   │   ├── analytics/                  # sessions de lecture, événements
│   │   ├── qr/                         # génération + redirection dynamique
│   │   ├── billing/                    # plans, quotas, Stripe
│   │   └── audit/                      # journal d'activité
│   │
│   ├── components/                     # UI partagée, atomique
│   │   ├── ui/                         # Button, Input, Dialog, Tabs, Popover… (shadcn)
│   │   ├── layout/                     # Shell, Sidebar, Topbar, Breadcrumbs
│   │   ├── feedback/                   # Toasts, EmptyState, Skeletons, ErrorBoundary
│   │   ├── editor/                     # Toolbar, LayersPanel, PropertyPanel, Rulers
│   │   ├── flipbook/                   # Reader, PageControls, ThumbnailStrip
│   │   ├── charts/                     # LineCard, PieCard, KpiCard, DataTable
│   │   └── brand/                      # ColorSwatch, LogoPicker, FontPicker
│   │
│   ├── lib/
│   │   ├── db/
│   │   │   ├── prisma.ts               # singleton + extension tenant guard
│   │   │   └── tenant-context.ts       # AsyncLocalStorage (orgId, userId, role)
│   │   ├── auth/
│   │   │   ├── config.ts               # NextAuth providers + callbacks
│   │   │   └── guards.ts               # requireRole(), assertOrgAccess()
│   │   ├── storage/
│   │   │   ├── storage.port.ts
│   │   │   ├── r2.adapter.ts
│   │   │   └── s3.adapter.ts
│   │   ├── queue/
│   │   │   ├── queue.client.ts         # BullMQ + Redis
│   │   │   └── jobs.registry.ts
│   │   ├── ai/
│   │   │   ├── provider.port.ts        # interface commune
│   │   │   ├── openai.adapter.ts
│   │   │   ├── qwen.adapter.ts
│   │   │   ├── prompts/                # versionnés, testés
│   │   │   └── schemas/                # Zod : sorties LLM strictes
│   │   ├── imaging/
│   │   │   ├── sharp.pipeline.ts       # webp/avif, resize, palette, détourage
│   │   │   └── color.cmyk.ts           # conversion ICC pour l'impression
│   │   ├── pdf/
│   │   │   ├── render.scene.ts         # Fabric headless → image de page
│   │   │   └── compose.print.ts        # assemblage + fonds perdus
│   │   ├── validation/                 # schémas Zod partagés (DTO)
│   │   ├── observability/              # logger structuré, tracing, Sentry
│   │   └── utils/                      # cn(), formatBytes(), slugify()…
│   │
│   ├── server/
│   │   ├── actions/                    # Server Actions (mutations formulaire)
│   │   └── middleware/                 # withTenant, withRole, withRateLimit
│   │
│   ├── hooks/                          # useCanvas, useAutosave, useFlipbook…
│   ├── types/                          # types globaux, augmentations Next
│   └── config/
│       ├── site.ts                     # nom, URLs, metadata
│       ├── formats.ts                  # presets A4/A5/carré/story, DPI, bleed
│       ├── plans.ts                    # quotas par plan
│       └── fonts.ts                    # catalogue de polices (self-hosted)
│
├── workers/                            # process séparé (node)
│   ├── index.ts                        # bootstrap BullMQ
│   ├── analysis.worker.ts              # pipeline IA
│   ├── thumbnail.worker.ts             # rendu des vignettes de page
│   ├── export.worker.ts                # PDF print / web
│   └── image.worker.ts                 # renditions Sharp, détourage
│
├── public/
│   ├── fonts/                          # polices auto-hébergées (pas de Google Fonts)
│   └── textures/                       # papier, grain, reliure (flipbook)
│
├── tests/
│   ├── unit/                           # domaine pur (vitest)
│   ├── integration/                    # repositories + RLS
│   └── e2e/                            # parcours critique (playwright)
│
└── docs/
    ├── architecture.md                 # ce document
    ├── adr/                            # décisions horodatées
    └── api.md
```

### Anatomie interne d'un module (règle uniforme)

```
modules/project/
├── domain/
│   ├── entities/project.entity.ts          # invariants, aucune dépendance framework
│   ├── value-objects/page-format.vo.ts
│   ├── events/project-published.event.ts
│   ├── repositories/project.repository.ts  # PORT (interface)
│   └── services/page-order.service.ts
├── application/
│   ├── use-cases/create-project.use-case.ts
│   ├── use-cases/publish-project.use-case.ts
│   ├── dto/create-project.dto.ts           # Zod
│   └── mappers/project.mapper.ts
├── infrastructure/
│   ├── prisma-project.repository.ts        # ADAPTER
│   └── project.cache.ts                    # Redis
└── presentation/
    ├── project.actions.ts                  # Server Actions
    └── components/ProjectCard.tsx
```

**Règle d'or** : `domain/` n'importe rien de `next`, `react`, `prisma` ou `@/app`.
Le sens des dépendances va toujours `presentation → application → domain ← infrastructure`.

---

## 4. Flux de données critiques

### 4.1 Édition & sauvegarde

```
Fabric event ──▶ EditorController (imperative, hors React)
                   │  command stack en mémoire (undo/redo instantané)
                   ▼
              Autosave (debounce 2,5 s)
                   │  PATCH /api/projects/:id/canvas  { revision, pages[] }
                   ▼
          Zod validation ──▶ ProjectRepository.savePages()
                   │  conflit de révision → 409 + merge manuel proposé
                   ▼
        Snapshot ProjectVersion (jalons : publication, import IA, toutes les 10 min)
```

### 4.2 Document → Cahier (pipeline IA)

```
Upload (PDF/DOCX/XLSX) ─▶ Asset (status PROCESSING)
        │
        ▼  worker: extract  (pdf-parse / mammoth / xlsx)
   texte brut + tableaux + images
        │
        ▼  LLM étapes 1→3   (résumé exécutif, structure, KPI)
   DocumentAnalysis.structure  (JSON validé Zod)
        │
        ▼  étape 4 : specs de graphiques  → Recharts
        │
        ▼  étape 5 : layout  → 4..10 pages (canvasJson + PageElement)
   Project brouillon + ProjectVersion "Généré par NAYORA"
        │
        ▼
   Éditeur ouvert sur le cahier, prêt à ajuster
```

Chaque étape écrit `AiJob.progress` → l'UI écoute `GET /api/jobs/:id/stream` (SSE).
Un échec en étape 5 conserve `DocumentAnalysis` (le client ne repaie pas l'extraction).

### 4.3 Publication & lecture

```
Project (APPROVED) ─▶ Publication (publicId, visibility, readerSettings)
        │
        ├─▶ /v/{publicId}  → Reader (Server Component + îlot client WebGL)
        │        └─▶ beacon /api/track → AnalyticsSession / AnalyticsEvent (Redis buffer → PG)
        └─▶ QR court /r/{shortCode} → 302 vers page ciblée + QR_SCAN
```

---

## 5. RBAC

| Capacité | OWNER | ADMIN | EDITOR | REVIEWER | CLIENT |
|---|---|---|---|---|---|
| Gérer la facturation | ✅ | ❌ | ❌ | ❌ | ❌ |
| Supprimer l'organisation | ✅ | ❌ | ❌ | ❌ | ❌ |
| Inviter / changer les rôles | ✅ | ✅ | ❌ | ❌ | ❌ |
| Brand kit & médiathèque | ✅ | ✅ | ✅ | 👁 | ❌ |
| Créer / éditer un projet | ✅ | ✅ | ✅ | ❌ | ❌ |
| Valider (approuver) | ✅ | ✅ | ❌ | ✅ | ❌ |
| Publier / exporter | ✅ | ✅ | ✅ | ❌ | ❌ |
| Lancer une analyse IA | ✅ | ✅ | ✅ | ❌ | ❌ |
| Lire une publication privée | ✅ | ✅ | ✅ | ✅ | ✅ |

Contrôle appliqué **trois fois** : middleware de route, guard applicatif (`requireRole`), puis RLS.

---

## 6. Modèle de données — vue d'ensemble

25 modèles, 20 enums (`prisma/schema.prisma`, validé par `prisma validate`).

| Domaine | Modèles | Rôle |
|---|---|---|
| Identité | `User`, `Account`, `Session`, `VerificationToken` | Auth.js, OAuth + mot de passe |
| Tenancy | `Organization`, `Membership`, `Invitation`, `Subscription`, `UsageRecord`, `ApiKey` | Isolation, rôles, quotas, API publique |
| Marque | `BrandKit` | Couleurs, polices, logos (asset lié) |
| Édition | `Project`, `Page`, `PageElement`, `ProjectVersion` | Canvas, interactions, historique |
| Médias | `Asset`, `AssetRendition` | Upload, dédup sha256, WebP/AVIF |
| IA | `DocumentAnalysis`, `AiJob` | Extraction, structure, coûts, progression |
| Diffusion | `Publication`, `QrCode` | Lien privé, lecteur, QR dynamique |
| Mesure | `AnalyticsSession`, `AnalyticsEvent` | Lecture anonymisée (RGPD) |
| Ops | `ExportJob`, `AuditLog` | Exports, traçabilité |

Points de conception à valider :

- **`Page.canvasJson` vs `PageElement`** : le visuel reste dans le JSON Fabric, seules les zones
  interactives sont normalisées (requêtables pour l'analytics).
- **`Page.position` non unique** : le réordonnancement s'écrit en une transaction qui réindexe
  la plage 0..n. Une contrainte `@@unique` provoquerait des deadlocks sur les permutations.
- **Coordonnées normalisées 0..1** sur `PageElement` : indépendantes du DPI, donc valides en
  print 300 DPI comme en lecteur mobile.
- **`Decimal(10,6)` pour `costUsd`** : les coûts LLM par page sont de l'ordre du millième de dollar ;
  `Float` accumulerait des erreurs sur les rapports de facturation.
- **Soft delete** sur `User`, `Organization`, `Project`, `Asset` uniquement — le reste est en cascade.

---

## 7. Ce qu'il reste à arbitrer avant l'étape 2

| Sujet | Options | Recommandation |
|---|---|---|
| Moteur canvas | Fabric.js 6 / Konva | **Fabric 6** — API objet plus riche (texte multi-section, groupes, sérialisation), export SVG natif |
| Flipbook | StPageFlip / React-Pageflip / custom WebGL | **StPageFlip** au MVP, wrapper React maison ; custom WebGL seulement si le page-curl doit être photoréaliste |
| Couche API | Server Actions / tRPC / REST | **Server Actions** pour les mutations UI, **REST** pour l'autosave canvas et les webhooks (besoin de `fetch` hors React) |
| Auth | NextAuth v5 / Clerk | **NextAuth v5** — pas de coût par utilisateur, contrôle total du multi-tenant |
| Stockage | R2 / S3 | **R2** par défaut, adaptateur S3 pour les clients qui l'exigent |
| LLM | OpenAI / Qwen | **Abstraction `AIProvider`** ; OpenAI par défaut, Qwen pour la zone APAC (coût/latence) |
| Éditeur de texte riche | TipTap / contenu Fabric natif | **Fabric natif** au MVP (un seul modèle de scène), TipTap en phase 2 pour les blocs de texte longs |

---

## 8. Étape suivante (après validation)

1. `package.json`, `tsconfig` strict, ESLint frontières de modules, Tailwind tokens.
2. `docker-compose` (Postgres + Redis + MinIO) et `.env.example`.
3. `lib/db/prisma.ts` + extension tenant + `rls.sql`.
4. Squelette du module `editor` : `SceneModel`, `EditorController`, `CommandStack`.
5. Premier composant : `CanvasStage` avec une page A4, un rectangle, un texte, un image placeholder,
   guides magnétiques et zoom/pan.
6. Tests unitaires du command stack (undo/redo, fusion de commandes).
