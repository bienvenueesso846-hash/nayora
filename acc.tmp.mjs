import { PrismaClient } from "@prisma/client";
const p = new PrismaClient();
const USER = await p.$queryRawUnsafe("select \"userId\" from memberships limit 1");
const uid = USER[0].userId;

// Reproduit exactement requireProjectAccess : portée utilisateur, pas encore d'org.
const rows = await p.$transaction(async (tx) => {
  await tx.$executeRawUnsafe(`SELECT set_config('app.current_user_id', '${uid}', true)`);
  return tx.project.findFirst({
    where: { id: "cmx6eky06000asnj9494jzhzq", deletedAt: null, organization: { deletedAt: null, memberships: { some: { userId: uid } } } },
    select: { id: true, title: true, organization: { select: { slug: true } } },
  });
});
console.log("requireProjectAccess simulé:", rows ? `OK · ${rows.title} (${rows.organization.slug})` : "null → 404");
await p.$disconnect();
