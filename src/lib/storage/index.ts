/**
 * Stockage objet — port unique, deux adaptateurs.
 *
 * Le domaine ne manipule que des **clés** (`orgs/x/projects/y/assets/z.webp`),
 * jamais des URL. Une URL signée expire ; une clé reste valable même si on
 * change de CDN, de bucket ou de fournisseur.
 *
 * En production (Vercel), le système de fichiers est en lecture seule : le
 * driver `local` n'existe que pour le développement. Le driver `s3` couvre
 * Cloudflare R2, AWS S3 et Supabase Storage (protocole S3-compatible).
 */

import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";

export interface PutObjectInput {
  readonly key: string;
  readonly body: Buffer;
  readonly contentType: string;
  readonly cacheControl?: string;
}

export interface StorageProvider {
  put(input: PutObjectInput): Promise<void>;
  /** Lecture côté serveur (fichiers privés : la clé ne suffit jamais, la route vérifie les droits). */
  get(key: string): Promise<Buffer>;
  publicUrl(key: string): string;
}

class LocalStorage implements StorageProvider {
  async put({ key, body }: PutObjectInput): Promise<void> {
    const target = path.join(process.cwd(), "public", "uploads", key);
    await mkdir(path.dirname(target), { recursive: true });
    await writeFile(target, body);
  }

  async get(key: string): Promise<Buffer> {
    return readFile(path.join(process.cwd(), "public", "uploads", key));
  }

  publicUrl(key: string): string {
    return `/uploads/${key}`;
  }
}

class S3Storage implements StorageProvider {
  private readonly client: S3Client;
  private readonly bucket: string;

  constructor() {
    const endpoint = process.env.STORAGE_ENDPOINT;
    this.bucket = process.env.STORAGE_BUCKET ?? "nayora";
    this.client = new S3Client({
      region: process.env.STORAGE_REGION ?? "auto",
      endpoint: endpoint || undefined,
      // R2 et Supabase Storage exigent le path-style ; AWS S3 le tolère.
      forcePathStyle: Boolean(endpoint),
      credentials: {
        accessKeyId: process.env.STORAGE_ACCESS_KEY_ID ?? "",
        secretAccessKey: process.env.STORAGE_SECRET_ACCESS_KEY ?? "",
      },
    });
  }

  async put({ key, body, contentType, cacheControl }: PutObjectInput): Promise<void> {
    await this.client.send(
      new PutObjectCommand({
        Bucket: this.bucket,
        Key: key,
        Body: body,
        ContentType: contentType,
        CacheControl: cacheControl ?? "public, max-age=31536000, immutable",
      }),
    );
  }

  async get(key: string): Promise<Buffer> {
    const res = await this.client.send(new GetObjectCommand({ Bucket: this.bucket, Key: key }));
    if (!res.Body) throw new Error("Objet vide");
    return Buffer.from(await res.Body.transformToByteArray());
  }

  publicUrl(key: string): string {
    const base = process.env.CDN_BASE_URL?.replace(/\/$/, "");
    if (base) return `${base}/${key}`;
    return `https://${this.bucket}.s3.amazonaws.com/${key}`;
  }
}

/**
 * Supabase Storage, via son API REST.
 *
 * Le protocole S3 de Supabase fonctionne aussi avec l'adaptateur ci-dessus,
 * mais il exige un couple de clés créé à la main dans le tableau de bord. La
 * clé `service_role`, elle, existe dès la création du projet : un seul secret
 * suffit pour uploader et servir les fichiers, et la mise en place du bucket
 * devient scriptable.
 *
 * Le fichier est servi par le CDN Supabase en lecture publique ; seul
 * l'écritage exige la clé serveur, qui ne doit jamais atteindre le client.
 */
class SupabaseStorage implements StorageProvider {
  constructor(private readonly config: SupabaseStorageConfig) {}

  async put({ key, body, contentType, cacheControl }: PutObjectInput): Promise<void> {
    const { baseUrl, bucket, serviceKey } = this.config;
    const response = await fetch(
      `${baseUrl}/storage/v1/object/${bucket}/${encodePath(key)}`,
      {
        method: "POST",
        headers: {
          authorization: `Bearer ${serviceKey}`,
          "content-type": contentType,
          "cache-control": cacheControl ?? "public, max-age=31536000, immutable",
          // Un même asset peut être ré-uploadé après correction d'un logo :
          // écraser vaut mieux que créer une deuxième clé orpheline.
          "x-upsert": "true",
        },
        body: new Uint8Array(body),
      },
    );

    if (!response.ok) {
      const detail = await response.text().catch(() => "");
      throw new Error(
        `Supabase Storage a répondu ${response.status} : ${detail.slice(0, 200) || "sans détail"}`,
      );
    }
  }

  async get(key: string): Promise<Buffer> {
    const { baseUrl, bucket, serviceKey } = this.config;
    const headers = { authorization: `Bearer ${serviceKey}` };
    let response = await fetch(`${baseUrl}/storage/v1/object/authenticated/${bucket}/${encodePath(key)}`, { headers, cache: "no-store" });
    if (!response.ok) response = await fetch(`${baseUrl}/storage/v1/object/${bucket}/${encodePath(key)}`, { headers, cache: "no-store" });
    if (!response.ok) throw new Error(`Supabase Storage a répondu ${response.status} à la lecture`);
    return Buffer.from(await response.arrayBuffer());
  }

  publicUrl(key: string): string {
    const { baseUrl, bucket, cdnBase } = this.config;
    if (cdnBase) return `${cdnBase}/${key}`;
    return `${baseUrl}/storage/v1/object/public/${bucket}/${key}`;
  }
}

/** Encode chaque segment sans toucher aux séparateurs : `a/b c.webp` reste un chemin. */
function encodePath(key: string): string {
  return key.split("/").map(encodeURIComponent).join("/");
}

export interface SupabaseStorageConfig {
  readonly baseUrl: string;
  readonly bucket: string;
  readonly serviceKey: string;
  /** Domaine dédié éventuel ; sinon l'URL publique du bucket est utilisée. */
  readonly cdnBase?: string;
}

/**
 * Résout la configuration Supabase, ou `null` si elle est incomplète.
 *
 * On accepte `SUPABASE_URL` complet ou seulement la référence du projet :
 * l'URL se déduit alors, ce qui évite une variable de plus à recopier.
 */
export function resolveSupabaseStorage(
  env: NodeJS.ProcessEnv = process.env,
): SupabaseStorageConfig | null {
  const explicit = env.SUPABASE_URL?.replace(/\/$/, "");
  const ref = env.SUPABASE_PROJECT_REF;
  const baseUrl = explicit || (ref ? `https://${ref}.supabase.co` : "");
  const serviceKey = env.SUPABASE_SERVICE_ROLE_KEY ?? "";

  if (!baseUrl || !serviceKey) return null;

  const cdnBase = env.CDN_BASE_URL?.replace(/\/$/, "");
  return { baseUrl, bucket: env.STORAGE_BUCKET ?? "nayora", serviceKey, ...(cdnBase ? { cdnBase } : {}) };
}

export class StorageNotConfiguredError extends Error {
  constructor(detail: string) {
    super(
      `Stockage non configuré (${detail}). Renseignez SUPABASE_URL (ou SUPABASE_PROJECT_REF), ` +
        "SUPABASE_SERVICE_ROLE_KEY et STORAGE_BUCKET.",
    );
    this.name = "StorageNotConfiguredError";
  }
}

export function createStorage(env: NodeJS.ProcessEnv = process.env): StorageProvider {
  const driver = env.STORAGE_DRIVER ?? (env.STORAGE_BUCKET ? "s3" : "local");

  if (driver === "supabase") {
    const config = resolveSupabaseStorage(env);
    if (!config) throw new StorageNotConfiguredError("driver supabase");
    return new SupabaseStorage(config);
  }

  return driver === "s3" ? new S3Storage() : new LocalStorage();
}

let cached: StorageProvider | null = null;

/**
 * Le pilote est mémorisé, mais une configuration incomplète ne doit pas
 * empoisonner le cache : on ne mémorise qu'une instance valide.
 */
export function storage(): StorageProvider {
  if (cached) return cached;
  cached = createStorage();
  return cached;
}

/** Clé déterministe : l'organisation est le premier segment (facilite la purge RGPD). */
export function assetKey(params: {
  organizationId: string;
  projectId?: string | null;
  filename: string;
}): string {
  const safe = params.filename
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-zA-Z0-9._-]/g, "-")
    .slice(-80);
  const stamp = Date.now().toString(36);
  const scope = params.projectId ? `projects/${params.projectId}` : "library";
  return `orgs/${params.organizationId}/${scope}/${stamp}-${safe}`;
}

export const ALLOWED_IMAGE_TYPES = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/svg+xml",
]);

export const MAX_UPLOAD_BYTES = 15 * 1024 * 1024;
