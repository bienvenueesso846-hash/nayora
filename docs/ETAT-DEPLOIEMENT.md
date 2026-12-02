# État du déploiement — 3 décembre 2026

## ✅ Supabase — opérationnel

| Élément | Valeur |
|---|---|
| Organisation | `nayora` (`epkhfvieqwbqukgznjzd`) |
| Projet | `nayora` — `ssusqvfwnmhmxdhmwnsb` |
| Région | `eu-west-3` (Paris) |
| Statut | `ACTIVE_HEALTHY` |
| PostgreSQL | 17.12 |
| Tables | 29 (dont `_prisma_migrations`) |
| Extensions | `citext`, `pg_trgm` |
| Rôle applicatif | `nayora_app` (non propriétaire, mot de passe 40 caractères) |

Chaînes de connexion : `.env.production.local` (chmod 600, ignoré par git).

```
Hôte pooler  : aws-0-eu-west-3.pooler.supabase.com
App (transaction) : 6543  ?pgbouncer=true&connection_limit=1&sslmode=require
Migrations (session) : 5432  ?sslmode=require
```

> Le pooler `aws-1-…` renvoie `tenant/user not found` pour ce projet.
> La connexion directe `db.….supabase.co` est **IPv6 uniquement** : inutilisable
> depuis Vercel (IPv4). Le pooler `aws-0` est le seul chemin viable.

### Données présentes

`demo@nayora.app` / `Nayora2026!` — organisation `maison-truffaut`, un cahier de
6 pages composé par le moteur de layout, une publication live.

### Vérifications de bout en bout (serveur de production local, base Supabase réelle)

```
GET  /                                             200
GET  /connexion                                    200
GET  /app  (sans session)                          307 → /connexion
POST /api/auth/callback/credentials                302 + session JWT
GET  /app  (session)                               307 → /maison-truffaut
GET  /maison-truffaut                              200   (projet + utilisateur rendus)
GET  /maison-truffaut/projets                      200
GET  /…/projets/<id>/editeur                       200   (canvas « Plan de travail »)
GET  /maison-truffaut/marque | /equipe | /ia       200
POST /api/projects/<id>/publish                    200   { publicId, version }
GET  /v/<publicId>                                 200   6 pages feuilletables
GET  /api/qr/<publicId>                            200   image/png 6 060 o
PATCH /api/projects/<id>/canvas (révision fausse)  409   + serverRevision
```

## 🐛 Bug réel corrigé pendant ce test

`asTenant()` retournait la promesse Prisma sans l'attendre. Un `PrismaPromise`
est **paresseux** : il ne s'exécute qu'au `.then()`. L'abonnement était donc
enregistré *après* la sortie de `AsyncLocalStorage.run`, et l'extension Prisma
ne voyait plus aucun contexte tenant → `TenantContextMissingError` → 500 sur
l'éditeur, la liste de projets, la marque et l'équipe. Le tableau de bord
fonctionnait par accident (il utilisait `Promise.all` à l'intérieur de la portée).

Correctif : `runWithTenant(ctx, async () => await fn())`.

## ⏳ GitHub — autorisation en attente

Aucune session GitHub sur la machine (`gh auth status` → not logged in), et
aucun outil GitHub dans le catalogue MCP. Le flux par code à usage unique est
lancé : l'utilisateur doit saisir le code affiché sur
<https://github.com/login/device>. Dès l'autorisation, `gh repo create` +
`git push` prennent dix secondes.

## ⏳ Vercel — non authentifié

`vercel whoami` → `Logged out`. Il faut soit `vercel login` (flux device), soit
un `VERCEL_TOKEN`. Une fois lié, les variables à définir sont listées dans
`scripts/deploy.sh`.

## Reste à faire après autorisation

1. `gh repo create nayora --private --source=. --remote=origin --push`
2. `vercel link` + variables (`DATABASE_URL`, `AUTH_SECRET`, `GROQ_API_KEY`…)
3. `vercel --prod`
4. Vérifier `/inscription` → création d'atelier → publication.

## Rappel de sécurité

`.env.production.local` contient le mot de passe de `nayora_app`. Il est exclu
de git. Lors du déploiement Vercel, ces valeurs doivent être copiées dans les
variables d'environnement du projet, jamais commitées.
