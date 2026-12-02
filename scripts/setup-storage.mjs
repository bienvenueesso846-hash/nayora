#!/usr/bin/env node
/**
 * Crée (ou met à jour) le bucket Supabase Storage de NAYORA.
 *
 * Idempotent : relançable sans risque. Le bucket est public en lecture —
 * les lecteurs doivent afficher une image sans jeton — mais l'écriture reste
 * réservée à la clé `service_role`, utilisée uniquement côté serveur.
 *
 * Usage :
 *   SUPABASE_URL=… SUPABASE_SERVICE_ROLE_KEY=… STORAGE_BUCKET=nayora \
 *     node scripts/setup-storage.mjs
 */

const url = (process.env.SUPABASE_URL ?? "").replace(/\/$/, "");
const key = process.env.SUPABASE_SERVICE_ROLE_KEY ?? "";
const bucket = process.env.STORAGE_BUCKET ?? "nayora";

if (!url || !key) {
  console.error("SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont obligatoires.");
  process.exit(1);
}

const headers = {
  authorization: `Bearer ${key}`,
  "content-type": "application/json",
};

const body = {
  id: bucket,
  name: bucket,
  public: true,
  file_size_limit: 15 * 1024 * 1024,
  allowed_mime_types: ["image/webp", "image/png", "image/jpeg", "image/avif", "image/svg+xml"],
};

async function main() {
  const create = await fetch(`${url}/storage/v1/bucket`, {
    method: "POST",
    headers,
    body: JSON.stringify(body),
  });

  if (create.ok) {
    console.log(`bucket « ${bucket} » créé (public en lecture).`);
  } else {
    const detail = await create.text().catch(() => "");
    if (!/already exists|duplicate/i.test(detail)) {
      console.error(`création refusée (${create.status}) : ${detail.slice(0, 300)}`);
      process.exit(1);
    }
    console.log(`bucket « ${bucket} » déjà présent — mise à jour de la configuration.`);

    const update = await fetch(`${url}/storage/v1/bucket/${bucket}`, {
      method: "PUT",
      headers,
      body: JSON.stringify(body),
    });
    if (!update.ok) {
      console.error(`mise à jour refusée (${update.status}) : ${(await update.text()).slice(0, 300)}`);
      process.exit(1);
    }
  }

  // Vérification réelle de la lecture publique, sur un objet absent.
  //
  // En GET, Supabase répond 404 « Object not found » : le bucket est joignable,
  // c'est ce qu'on veut savoir. En HEAD il répond 400, ce qui ferait croire à
  // une policy manquante. On interroge donc en GET et on lit le corps.
  const probe = `${url}/storage/v1/object/public/${bucket}/.nayora-probe`;
  const readBack = await fetch(probe);
  const readDetail = await readBack.text().catch(() => "");
  // Supabase renvoie un statut 400 accompagné d'un corps 404 « NoSuchKey »
  // pour un objet absent : c'est le statut HTTP qui trompe, pas le corps.
  const reachable = readBack.ok || /Object not found|NoSuchKey|not_found/i.test(readDetail);
  console.log(
    reachable
      ? `Lecture publique confirmée (HTTP ${readBack.status} sur objet absent — normal).`
      : `Lecture publique à vérifier : HTTP ${readBack.status} — ${readDetail.slice(0, 160)}`,
  );

  console.log(`URL publique : ${url}/storage/v1/object/public/${bucket}/<clé>`);
}

main().catch((error) => {
  console.error("échec :", error.message);
  process.exit(1);
});
