// Diagnostic en lecture seule : l'inscription peut-elle aboutir ?
// Aucun enregistrement n'est laissé : tout se passe dans une transaction annulée.
import { PrismaClient } from "@prisma/client";
import { readFileSync } from "node:fs";

const env = Object.fromEntries(
  readFileSync(new URL("../.env.production.local", import.meta.url), "utf8")
    .split("\n")
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith("#"))
    .map((l) => {
      const i = l.indexOf("=");
      return [l.slice(0, i), l.slice(i + 1).replace(/^["']|["']$/g, "")];
    }),
);

const prisma = new PrismaClient({ datasources: { db: { url: env.DIRECT_DATABASE_URL } } });

async function count(label, fn) {
  try {
    console.log(`${label}: ${await fn()}`);
  } catch (e) {
    console.log(`${label}: ERREUR ${e.code ?? ""} ${String(e.message).split("\n")[0]}`);
  }
}

await count("users", () => prisma.user.count());
await count("organizations", () => prisma.organization.count());
await count("memberships", () => prisma.membership.count());
await count("subscriptions", () => prisma.subscription.count());
await count("brand_kits", () => prisma.brandKit.count());
await count("projects", () => prisma.project.count());
await count("commandes", () => prisma.commande.count());

const marque = `DIAG-${Date.now()}`;
let verdict = "inconnu";
try {
  await prisma.$transaction(async (tx) => {
    const u = await tx.user.create({
      data: { name: "Diagnostic", email: `${marque.toLowerCase()}@example.invalid`, passwordHash: "x", locale: "fr" },
      select: { id: true },
    });
    const o = await tx.organization.create({
      data: { name: marque, slug: marque.toLowerCase(), ownerId: u.id, plan: "STARTER", trialEndsAt: new Date() },
      select: { id: true },
    });
    await tx.membership.create({ data: { organizationId: o.id, userId: u.id, role: "OWNER", isBilling: true } });
    await tx.subscription.create({ data: { organizationId: o.id, plan: "STARTER", status: "TRIALING", seats: 1 } });
    await tx.brandKit.create({ data: { organizationId: o.id, name: `${marque} — identité`, isDefault: true, colors: [], fonts: [] } });
    throw new Error("ROLLBACK_VOLONTAIRE");
  });
} catch (e) {
  if (String(e.message).includes("ROLLBACK_VOLONTAIRE")) verdict = "OK — les 5 écritures passent";
  else verdict = `ECHEC ${e.code ?? ""} :: ${String(e.message).split("\n").slice(0, 4).join(" | ")}`;
}
console.log(`\ninscription (transaction annulée) : ${verdict}`);
await prisma.$disconnect();
