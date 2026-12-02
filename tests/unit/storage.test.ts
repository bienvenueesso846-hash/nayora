import { afterEach, describe, expect, it, vi } from "vitest";
import {
  StorageNotConfiguredError,
  createStorage,
  resolveSupabaseStorage,
} from "@/lib/storage";

const SERVICE_KEY = "service-role-test";

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("resolveSupabaseStorage", () => {
  it("déduit l'URL depuis la référence du projet", () => {
    const config = resolveSupabaseStorage({
      SUPABASE_PROJECT_REF: "ssusqvfwnmhmxdhmwnsb",
      SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
    } as unknown as NodeJS.ProcessEnv);

    expect(config?.baseUrl).toBe("https://ssusqvfwnmhmxdhmwnsb.supabase.co");
    expect(config?.bucket).toBe("nayora");
  });

  it("préfère SUPABASE_URL explicite et retire la barre finale", () => {
    const config = resolveSupabaseStorage({
      SUPABASE_URL: "https://exemple.supabase.co/",
      SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
      STORAGE_BUCKET: "documents",
    } as unknown as NodeJS.ProcessEnv);

    expect(config?.baseUrl).toBe("https://exemple.supabase.co");
    expect(config?.bucket).toBe("documents");
  });

  it("renvoie null sans clé serveur : mieux vaut échouer tôt que publier en anonyme", () => {
    const config = resolveSupabaseStorage({
      SUPABASE_PROJECT_REF: "abc",
    } as unknown as NodeJS.ProcessEnv);

    expect(config).toBeNull();
  });

  it("renvoie null sans URL ni référence", () => {
    const config = resolveSupabaseStorage({
      SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
    } as unknown as NodeJS.ProcessEnv);

    expect(config).toBeNull();
  });
});

describe("createStorage", () => {
  it("refuse explicitement un driver supabase incomplet", () => {
    expect(() =>
      createStorage({ STORAGE_DRIVER: "supabase" } as unknown as NodeJS.ProcessEnv),
    ).toThrow(StorageNotConfiguredError);
  });

  it("construit l'URL publique d'un bucket", () => {
    const env = {
      STORAGE_DRIVER: "supabase",
      SUPABASE_URL: "https://exemple.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
      STORAGE_BUCKET: "nayora",
    } as unknown as NodeJS.ProcessEnv;

    const store = createStorage(env);
    expect(store.publicUrl("orgs/a/projects/b/x.webp")).toBe(
      "https://exemple.supabase.co/storage/v1/object/public/nayora/orgs/a/projects/b/x.webp",
    );
  });

  it("laisse CDN_BASE_URL prendre la main quand un domaine dédié existe", () => {
    const env = {
      STORAGE_DRIVER: "supabase",
      SUPABASE_URL: "https://exemple.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
      CDN_BASE_URL: "https://cdn.nayora.fr/",
    } as unknown as NodeJS.ProcessEnv;

    expect(createStorage(env).publicUrl("orgs/a/x.webp")).toBe("https://cdn.nayora.fr/orgs/a/x.webp");
  });
});

describe("upload Supabase", () => {
  it("encode chaque segment du chemin sans casser les séparateurs", async () => {
    const calls: Array<{ url: string; init: RequestInit }> = [];
    vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
      calls.push({ url, init });
      return new Response("", { status: 200 });
    });

    const store = createStorage({
      STORAGE_DRIVER: "supabase",
      SUPABASE_URL: "https://exemple.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
      STORAGE_BUCKET: "nayora",
    } as unknown as NodeJS.ProcessEnv);

    await store.put({
      key: "orgs/a/projects/b/logo été.webp",
      body: Buffer.from("x"),
      contentType: "image/webp",
    });

    expect(calls[0]?.url).toBe(
      "https://exemple.supabase.co/storage/v1/object/nayora/orgs/a/projects/b/logo%20%C3%A9t%C3%A9.webp",
    );
    const headers = calls[0]?.init.headers as Record<string, string>;
    expect(headers.authorization).toBe(`Bearer ${SERVICE_KEY}`);
    expect(headers["x-upsert"]).toBe("true");
  });

  it("remonte le statut et le corps du fournisseur en cas d'échec", async () => {
    vi.stubGlobal("fetch", async () => new Response("Bucket not found", { status: 404 }));

    const store = createStorage({
      STORAGE_DRIVER: "supabase",
      SUPABASE_URL: "https://exemple.supabase.co",
      SUPABASE_SERVICE_ROLE_KEY: SERVICE_KEY,
    } as unknown as NodeJS.ProcessEnv);

    await expect(
      store.put({ key: "a.webp", body: Buffer.from("x"), contentType: "image/webp" }),
    ).rejects.toThrow(/404.*Bucket not found/s);
  });
});
