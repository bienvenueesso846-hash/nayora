Test navigateur réel de /atelier (Chromium + Playwright Python), hors CI.
1. `bash build.sh` : empaquète le vrai composant `Atelier.tsx` avec esbuild.
2. Placer les photos de test dans le dossier `IN` de `e2e.py`, puis `python3 e2e.py`.
Résultat de la dernière exécution : 40/40 (voir le rapport de la PR).
