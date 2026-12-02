import { PrismaClient } from "@prisma/client";
import { writeFileSync } from "node:fs";

const ORG = "cmx6ekuyn0002snj909kfk9nq";
const PROJECT = "cmx6eky06000asnj9494jzhzq";
const prisma = new PrismaClient();

const withoutContext = await prisma.project.count();

const inside = await prisma.$transaction(async (tx) => {
  await tx.$executeRawUnsafe(
    `SELECT set_config('app.current_org_id', '${ORG}', true)`,
  );
  const project = await tx.project.findUnique({
    where: { id: PROJECT },
    select: { title: true, updatedAt: true },
  });
  return { count: await tx.project.count(), project };
});

console.log("projects sans contexte :", withoutContext);
console.log("projects avec contexte :", inside.count, "·", inside.project?.title);
writeFileSync("/tmp/revision.txt", String(inside.project.updatedAt.getTime()));

await prisma.$disconnect();
