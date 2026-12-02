import { PrismaClient } from "@prisma/client";
import { writeFileSync } from "node:fs";
const p = new PrismaClient();
const ORG = "cmx6ekuyn0002snj909kfk9nq";
const none = await p.project.count();
const inside = await p.$transaction(async (tx) => {
  await tx.$executeRawUnsafe(`SELECT set_config('app.current_org_id', '${ORG}', true)`);
  return { n: await tx.project.count(), total: await tx.page.count() };
});
const other = "cmx6lw1ad0002jq0868yzfbt6";
const leak = await p.$transaction(async (tx) => {
  await tx.$executeRawUnsafe(`SELECT set_config('app.current_org_id', '${ORG}', true)`);
  return tx.project.findMany({ where: { organizationId: other }, select: { id: true } });
});
console.log(`sans contexte: ${none} projet(s) · avec contexte: ${inside.n} projet(s), ${inside.total} page(s)`);
console.log(`fuite cross-tenant: ${leak.length} ligne(s)`);
writeFileSync("/tmp/rev.txt", String(inside.n));
await p.$disconnect();
