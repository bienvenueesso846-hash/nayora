# Déploiement NAYORA — Supabase · GitHub · Vercel

Trois services, un seul ordre possible : **base → repo → hébergement**.
Inverser l'ordre fait échouer le build (pas de `DATABASE_URL`) et laisse un
projet Vercel cassé à réparer.

---

## 0. Prérequis (une seule fois)

```bash
gh auth login            # GitHub CLI
npm i -g vercel          # Vercel CLI
vercel login
```

Supabase : créer le projet depuis le dashboard (région `eu-west-3` pour des
clients français), puis récupérer les deux chaînes de connexion dans
**Project Settings → Database → Connection string** :

| Usage | Port | Variable |
|---|---|---|
| Application (pooler, mode transaction) | 6543 | `DATABASE_URL` |
| Migrations (connexion directe) | 5432 | `DIRECT_DATABASE_URL` |

```
DATABASE_URL="postgresql://postgres.<ref>:<pwd>@aws-0-eu-west-3.pooler.supabase.com:6543/postgres?pgbouncer=true&connection_limit=1"
DIRECT_DATABASE_URL="postgresql://postgres.<ref>:<pwd>@aws-0-eu-west-3.pooler.supabase.com:5432/postgres"
```

`connection_limit=1` est obligatoire en serverless : chaque fonction Lambda
ouvre sa propre connexion, et un pool de 10 par instance sature le pooler.

## 1. Base de données

```bash
export DATABASE_URL="…6543…"
export DIRECT_DATABASE_URL="…5432…"

npx prisma migrate deploy                       # schéma
psql "$DIRECT_DATABASE_URL" -f prisma/constraints.sql   # RLS, index partiels, triggers
npm run db:seed                                 # compte de démo (optionnel)
```

Le seed crée `demo@nayora.app` / `Nayora2026!` avec un cahier de 6 pages déjà
composé par le moteur de layout.

> **RLS** : les policies supposent que l'application se connecte avec un rôle
> *non propriétaire*. Avec l'utilisateur `postgres` de Supabase, PostgreSQL
> contourne la RLS. L'isolation reste assurée par l'extension Prisma
> (`src/lib/db/prisma.ts`). Pour activer la double barrière, créer un rôle
> `nayora_app` et l'utiliser dans `DATABASE_URL` — voir `prisma/constraints.sql`.

## 2. Stockage

Supabase Storage expose un endpoint S3 :

```
STORAGE_DRIVER="s3"
STORAGE_BUCKET="nayora"
STORAGE_REGION="eu-west-3"
STORAGE_ENDPOINT="https://<ref>.supabase.co/storage/v1/s3"
STORAGE_ACCESS_KEY_ID="…"      # Storage → S3 access keys
STORAGE_SECRET_ACCESS_KEY="…"
CDN_BASE_URL="https://<ref>.supabase.co/storage/v1/object/public/nayora"
```

Créer le bucket `nayora` en **public** (les renditions sont déjà optimisées et
ne contiennent aucune donnée sensible) ou privé + URLs signées si le client
l'exige.

## 3. GitHub

```bash
gh repo create nayora --private --source=. --remote=origin --push
```

Le workflow `.github/workflows/ci.yml` s'exécute à chaque push : types, tests,
build. Il n'a besoin d'aucun secret.

## 4. Vercel

```bash
vercel link
vercel env add DATABASE_URL production
vercel env add DIRECT_DATABASE_URL production
vercel env add AUTH_SECRET production          # openssl rand -base64 32
vercel env add NEXT_PUBLIC_APP_URL production  # https://nayora.vercel.app
vercel env add STORAGE_DRIVER production
vercel env add STORAGE_BUCKET production
vercel env add STORAGE_REGION production
vercel env add STORAGE_ENDPOINT production
vercel env add STORAGE_ACCESS_KEY_ID production
vercel env add STORAGE_SECRET_ACCESS_KEY production
vercel env add CDN_BASE_URL production
vercel env add GROQ_API_KEY production
vercel env add ANALYTICS_SALT production

vercel --prod
```

`vercel.json` fixe `buildCommand` à `prisma generate && next build` : sans cela,
le client Prisma n'existe pas au moment de la compilation et le build échoue
sur `@prisma/client did not initialize yet`.

La région est `cdg1` (Paris) : la base est en `eu-west-3`, la latence
aller-retour reste sous 5 ms.

## 5. Vérification post-déploiement

```bash
curl -s https://<domaine>/api/qr/demo | head -c 20   # 404 attendu sans publication
```

1. `/inscription` → créer un atelier.
2. `/studio` → créer un projet, ajouter du texte, attendre « Enregistré ».
3. « Publier » → ouvrir le lien `/v/<publicId>`.
4. Revenir au tableau de bord : le compteur de lectures doit passer à 1.
5. Studio IA → coller 300 caractères → générer un cahier.

## Limites connues de cette version

- **Export PDF** : rastérisé en RGB. Conforme web et impression bureautique ;
  pas de séparation CMJN pour un façonnier offset (worker serveur, phase 2).
- **Invitations** : modèle et rôles en place, envoi d'e-mail non branché.
- **Mot de passe de publication** : `PASSWORD` existe en base, le lecteur ne
  l'interprète pas encore — la publication se fait en `PUBLIC_EMBED`.
- **Recherche plein texte** : index trigram posés, pas encore exposés dans l'UI.
