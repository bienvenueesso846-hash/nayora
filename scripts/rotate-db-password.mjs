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

const target = new URL(env.DIRECT_DATABASE_URL);
const strongPassword = decodeURIComponent(target.password);

const client = new pg.Client({
  host: target.hostname,
  port: Number(target.port),
  user: target.username,
  password: "Tmp_EGJR4D9v5fXh0SLv1OB4lgt1",
  database: "postgres",
  ssl: { rejectUnauthorized: false },
});

await client.connect();
await client.query(`ALTER ROLE nayora_app PASSWORD '${strongPassword.replace(/'/g, "''")}'`);
const { rows } = await client.query("SELECT current_user, current_database()");
console.log("connecté en tant que:", rows[0].current_user, "| base:", rows[0].current_database);
await client.end();
console.log("mot de passe applicatif pivoté.");
