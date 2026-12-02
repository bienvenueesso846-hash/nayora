import { PrismaClient } from "@prisma/client";

const prisma = new PrismaClient();
const A = "cmx6ekuyn0002snj909kfk9nq"; // maison-truffaut
const B = "cmx6lw1ad0002jq0868yzfbt6"; // hotel-bienvenue

async function scoped(orgId) {
  return prisma.$transaction(async (tx) => {
    if (orgId) {
      await tx.$executeRawUnsafe(`SELECT set_config('app.current_org_id', '${orgId}', true)`);
    }
    const projects = await tx.project.count();
    const pages = await tx.page.count();
    const assets = await tx.asset.count();
    const publications = await tx.publication.count();
    return { projects, pages, assets, publications };
  });
}

const rows = {
  "sans contexte": await scoped(null),
  "org A (maison-truffaut)": await scoped(A),
  "org B (hotel-bienvenue)": await scoped(B),
};

for (const [label, value] of Object.entries(rows)) {
  console.log(
    label.padEnd(26),
    "projets", value.projects,
    "· pages", value.pages,
    "· assets", value.assets,
    "· publications", value.publications,
  );
}

// Tentative de fuite horizontale : contexte A, filtre explicite sur B.
const leak = await prisma.$transaction(async (tx) => {
  await tx.$executeRawUnsafe(`SELECT set_config('app.current_org_id', '${A}', true)`);
  return tx.project.findMany({ where: { organizationId: B }, select: { id: true } });
});
console.log("fuite cross-tenant (contexte A, filtre B) :", leak.length, "ligne(s)");

await prisma.$disconnect();
