# NAYORA

Atelier de fabrication documentaire : du fichier brut client (PDF, Word, Excel, photos)
au cahier feuilletable publié, mesuré et exportable en impression.

État : **étape 2 — socle technique + moteur canvas**. Le schéma de données est figé (v1),
le noyau d'édition est implémenté et testé. L'authentification, la persistance HTTP et
le lecteur flipbook arrivent aux étapes suivantes.

---

## Démarrage

```bash
cp .env.example .env.local
docker compose up -d           # PostgreSQL 16 + Redis 7 + MinIO

npm install
npm run db:migrate             # applique prisma/migrations
npm run db:deploy              # contraintes, index partiels et RLS
npm run db:generate

npm run dev
```

Vérifications :

```bash
npm test                       # 74 tests unitaires du domaine
npm run typecheck              # TypeScript strict, zéro `any` implicite
npm run lint                   # frontières de modules
```

---

## Ce qui est livré

| Domaine | Fichier | État |
|---|---|---|
| Modèle de données | `prisma/schema.prisma` | 27 modèles, 23 enums, validé + client généré |
| Isolation multi-tenant | `prisma/constraints.sql` | RLS, index partiels, contrainte différée, triggers |
| Audit du schéma | `docs/SCHEMA-FIXES.md` | 20 défauts corrigés, chacun justifié |
| Architecture | `docs/ARCHITECTURE.md` | 8 ADR, arborescence, flux, RBAC |
| Moteur d'édition | `src/modules/editor/domain/` | géométrie, magnétisme, undo/redo, pagination |
| Contrat canvas | `src/modules/project/domain/canvas-document.ts` | validation Zod du document |
| Hôte Fabric | `src/components/editor/CanvasStage.tsx` | zoom, pan, guides, sélection |
| Autosave | `src/hooks/use-autosave.ts` | debounce, annulation, conflit 409 |
| Accès données | `src/lib/db/prisma.ts` | extension tenant + `SET LOCAL` par transaction |

## Décisions structurantes

1. **Le millimètre est la vérité, le pixel est un rendu.** `formats.ts` convertit à la
   demande ; aucune taille n'est stockée en pixels sans son DPI.
2. **Le canvas n'est pas un state React.** Fabric est piloté impérativement ; React ne
   connaît que zoom, sélection et chargement.
3. **Une publication épingle une version.** Un lien diffusé ne change jamais sous les
   yeux du lecteur.
4. **Le domaine ne connaît ni React, ni Prisma, ni le réseau.** Vérifié par
   `eslint-plugin-boundaries`, pas par la discipline.

## Prochaines étapes

1. Auth.js v5 : providers, sessions, `getTenantContext()` depuis la requête.
2. Route `PATCH /api/projects/:id/canvas` + `SaveCanvasUseCase` (révision optimiste).
3. Lecteur StPageFlip + tracking anonymisé.
4. Pipeline IA `extract → summarize → structure → layout` avec jobs BullMQ.
5. Export PDF print (Fabric headless + pdf-lib) et web.
