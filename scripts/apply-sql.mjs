/**
 * Applique un fichier SQL (multi-instructions) via node-postgres.
 * Utilisé pour prisma/constraints.sql : les blocs DO $$ ... $$ contiennent des
 * points-virgules, un découpage naïf casserait le script. Le protocole simple
 * de PostgreSQL parse le fichier entier correctement.
 *
 *   node scripts/apply-sql.mjs prisma/constraints.sql [--without-rls]
 */
import { readFileSync } from "node:fs";
import pg from "pg";

const env = Object.fromEntries(
  readFileSync(".env.production.local", "utf8")
    .split("\n")
    .filter((line) => line.includes("=") && !line.trim().startsWith("#"))
    .map((line) => {
      const index = line.indexOf("=");
      return [line.slice(0, index), line.slice(index + 1).replace(/^"|"$/g, "")];
    }),
);

let sql = readFileSync(process.argv[2], "utf8");
if (process.argv.includes("--without-rls")) {
  const cut = sql.indexOf("-- 7. Row Level Security");
  if (cut > 0) sql = sql.slice(0, cut);
}

const target = new URL(env.DIRECT_DATABASE_URL);
const client = new pg.Client({
  host: target.hostname,
  port: Number(target.port),
  user: decodeURIComponent(target.username),
  password: decodeURIComponent(target.password),
  database: "postgres",
  ssl: { rejectUnauthorized: false },
});

await client.connect();
await client.query(sql);
await client.end();
console.log(`✓ ${process.argv[2]} appliqué (${sql.length} octets)`);
