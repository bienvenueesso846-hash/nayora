#!/usr/bin/env bash
# =============================================================================
# Déploiement NAYORA en une commande — après authentification des CLIs.
#
#   ./scripts/deploy.sh
#
# Le script échoue AVANT toute action si une authentification ou une variable
# manque : un déploiement à moitié fait coûte plus cher qu'un refus net.
# =============================================================================
set -euo pipefail

need() { command -v "$1" >/dev/null 2>&1 || { echo "✗ $1 est requis."; exit 1; }; }
req()  { [ -n "${!1:-}" ] || { echo "✗ variable $1 manquante."; exit 1; }; }

need git; need gh; need npx

gh auth status >/dev/null 2>&1 || { echo "✗ GitHub non authentifié. Lancez : gh auth login"; exit 1; }
command -v vercel >/dev/null 2>&1 || { echo "✗ Vercel CLI absent. Lancez : npm i -g vercel"; exit 1; }
vercel whoami >/dev/null 2>&1 || { echo "✗ Vercel non authentifié. Lancez : vercel login"; exit 1; }

req DATABASE_URL
req DIRECT_DATABASE_URL
req AUTH_SECRET

echo "→ 1/4  Migrations Supabase"
DATABASE_URL="$DATABASE_URL" DIRECT_DATABASE_URL="$DIRECT_DATABASE_URL" npx prisma migrate deploy

echo "→ 2/4  Contraintes et RLS"
if command -v psql >/dev/null 2>&1; then
  psql "$DIRECT_DATABASE_URL" -f prisma/constraints.sql
else
  echo "  ⚠ psql absent — exécutez prisma/constraints.sql depuis le SQL Editor Supabase."
fi

echo "→ 3/4  Dépôt GitHub"
if git remote get-url origin >/dev/null 2>&1; then
  git push -u origin main
else
  gh repo create nayora --private --source=. --remote=origin --push
fi

echo "→ 4/4  Vercel"
vercel link --yes
for key in DATABASE_URL DIRECT_DATABASE_URL AUTH_SECRET NEXT_PUBLIC_APP_URL \
           STORAGE_DRIVER STORAGE_BUCKET STORAGE_REGION STORAGE_ENDPOINT \
           STORAGE_ACCESS_KEY_ID STORAGE_SECRET_ACCESS_KEY CDN_BASE_URL \
           GROQ_API_KEY ANALYTICS_SALT; do
  if [ -n "${!key:-}" ]; then
    printf '%s' "${!key}" | vercel env add "$key" production --force >/dev/null
    echo "  ✓ $key"
  fi
done
vercel --prod

echo "✓ Déploiement terminé."
