import { PrismaClient } from "@prisma/client";
const p = new PrismaClient();
const TABLES = ["projects","assets","brand_kits","invitations","api_keys","document_analyses","ai_jobs","qr_codes","comments","export_jobs","audit_logs","subscriptions","usage_records","pages","page_elements","asset_renditions","publications","project_versions","analytics_sessions","analytics_events"];
const on = process.argv[2] === "on";
for (const t of TABLES) await p.$executeRawUnsafe(`ALTER TABLE "${t}" ${on ? "FORCE" : "NO FORCE"} ROW LEVEL SECURITY`);
const rows = await p.$queryRawUnsafe("select count(*)::int as n from pg_class where relrowsecurity and relforcerowsecurity");
console.log(`FORCE ${on ? "armé" : "désarmé"} · tables forcées en base: ${rows[0].n}`);
await p.$disconnect();
