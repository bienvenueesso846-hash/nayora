import { TAILLE_MORCEAU, type RoleFichier } from "@/modules/prestation/domain/fichiers";

export type EnvoiResultat = { ok: true; id: string } | { ok: false; message: string };

async function message(res: Response, defaut: string): Promise<string> {
  const j = (await res.json().catch(() => null)) as { message?: string } | null;
  return j?.message ?? defaut;
}

/**
 * Envoie un fichier en morceaux de 3 Mo (l'hébergeur refuse les requêtes de plus de 4,5 Mo).
 * Chaque morceau est retenté deux fois ; le fichier n'est déclaré complet qu'une fois tous reçus.
 */
export async function envoyerFichier(
  prestationId: string,
  role: RoleFichier,
  fichier: File,
  surProgres?: (fraction: number) => void,
  f: typeof fetch = fetch,
): Promise<EnvoiResultat> {
  const base = `/api/prestations/${prestationId}/fichiers`;
  const decl = await f(base, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify({ role, nom: fichier.name, type: fichier.type, taille: fichier.size }),
  });
  if (!decl.ok) return { ok: false, message: await message(decl, "Fichier refusé.") };
  const { id, parts } = (await decl.json()) as { id: string; parts: number };

  for (let n = 0; n < parts; n += 1) {
    const morceau = fichier.slice(n * TAILLE_MORCEAU, (n + 1) * TAILLE_MORCEAU);
    let ok = false;
    let erreur = "Envoi interrompu, réessayez.";
    for (let essai = 0; essai < 3 && !ok; essai += 1) {
      try {
        const res = await f(`${base}/${id}?n=${n}`, { method: "PUT", headers: { "content-type": "application/octet-stream" }, body: morceau });
        if (res.ok) ok = true;
        else {
          erreur = await message(res, erreur);
          // Un refus clair (droits, taille) ne se règle pas en réessayant.
          if (res.status >= 400 && res.status < 500) break;
        }
      } catch {
        /* réseau coupé : on réessaie */
      }
    }
    if (!ok) return { ok: false, message: erreur };
    surProgres?.((n + 1) / parts);
  }

  const fin = await f(`${base}/${id}`, { method: "PATCH" });
  if (!fin.ok) return { ok: false, message: await message(fin, "Fichier incomplet.") };
  return { ok: true, id };
}
