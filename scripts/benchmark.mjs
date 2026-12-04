import { execFileSync, spawnSync } from "node:child_process";
import { readFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sql = readFileSync(path.join(root, "scripts/benchmark.sql"), "utf8");

let names;
try {
  names = execFileSync("docker", ["ps", "--format", "{{.Names}}"], {
    encoding: "utf8",
  })
    .split("\n")
    .map((name) => name.trim())
    .filter(Boolean);
} catch {
  process.stderr.write(
    "Docker is not available. Start Docker Desktop and run `npx supabase start` first.\n",
  );
  process.exit(1);
}

const expected = `supabase_db_${path.basename(root)}`;
const container =
  names.find((name) => name === expected) ??
  names.find((name) => name.startsWith("supabase_db_"));

if (!container) {
  process.stderr.write(
    "No local Supabase database container found. Run `npx supabase start` first.\n",
  );
  process.exit(1);
}

const result = spawnSync(
  "docker",
  [
    "exec",
    "-i",
    container,
    "psql",
    "-U",
    "postgres",
    "-d",
    "postgres",
    "-v",
    "ON_ERROR_STOP=1",
    "-f",
    "-",
  ],
  { input: sql, stdio: ["pipe", "inherit", "inherit"] },
);

if (result.error) {
  process.stderr.write(`${result.error.message}\n`);
  process.exit(1);
}

process.exit(result.status ?? 1);
