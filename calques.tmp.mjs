import { PrismaClient } from "@prisma/client";
import { writeFileSync } from "node:fs";
const ORG = "cmx6ekuyn0002snj909kfk9nq";
const PROJECT = "cmx6eky06000asnj9494jzhzq";
const prisma = new PrismaClient();
const { revision, pages } = await prisma.$transaction(async (tx) => {
  await tx.$executeRawUnsafe(`SELECT set_config('app.current_org_id', '${ORG}', true)`);
  const project = await tx.project.findUnique({ where: { id: PROJECT }, select: { updatedAt: true } });
  const rows = await tx.page.findMany({ where: { projectId: PROJECT }, orderBy: { position: "asc" } });
  return { revision: project.updatedAt.getTime(), pages: rows };
});
const scene = pages[0].canvasJson ?? { version: "5.3.0", objects: [] };
const objects = [
  { type: "textbox", text: "Titre de couverture", left: 300, top: 400, width: 1800, fontSize: 120, fontFamily: "Georgia", fill: "#0C0E13" },
  { type: "rect", left: 300, top: 700, width: 1200, height: 300, fill: "#C6A15B" },
];
writeFileSync("/tmp/payload.json", JSON.stringify({
  revision,
  payload: {
    revision,
    pages: pages.map((page, index) => ({
      id: page.id, position: index, name: page.name, role: page.role,
      widthPx: page.widthPx, heightPx: page.heightPx, dpi: page.dpi,
      bleedMm: page.bleedMm, safeMm: page.safeMm,
      canvasJson: index === 0 ? { version: "5.3.0", objects: [], ...(scene ?? {}), objects } : { version: "5.3.0", objects: [], ...(page.canvasJson ?? {}) },
    })),
    elements: [],
  },
}));
console.log("payload écrit · revision", revision, "· pages", pages.length);
await prisma.$disconnect();
