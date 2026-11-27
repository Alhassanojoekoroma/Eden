import { spawn } from "node:child_process";
import { existsSync, readFileSync } from "node:fs";
import { parse } from "dotenv";
import pg from "pg";

async function ready() {
  if (!existsSync(".local/test.env")) return false;
  const url = new URL(parse(readFileSync(".local/test.env")).DATABASE_URL);
  if (
    url.hostname !== "127.0.0.1" ||
    url.port !== "55439" ||
    url.pathname !== "/eden_test"
  )
    throw Error(
      "The local database launcher requires the isolated EDEN cluster.",
    );
  const db = new pg.Client({
    connectionString: url.href,
    connectionTimeoutMillis: 1200,
  });
  try {
    await db.connect();
    await db.query("SELECT 1");
    return true;
  } catch (error) {
    if (error.code === "ECONNREFUSED" || error.code === "57P03") return false;
    throw Error(
      "The loopback database did not accept the saved QA configuration.",
      { cause: error },
    );
  } finally {
    await db.end().catch(() => {});
  }
}

export async function ensureLocalDatabase() {
  if (await ready()) return;
  const child = spawn(
    process.execPath,
    ["node_modules/tsx/dist/cli.mjs", "scripts/local-db.ts"],
    {
      detached: true,
      windowsHide: true,
      stdio: "ignore",
    },
  );
  child.unref();
  for (let tries = 0; tries < 40; tries++) {
    await new Promise((resolve) => setTimeout(resolve, 500));
    if (await ready()) return;
    if (child.exitCode !== null && child.exitCode !== 0) break;
  }
  throw Error(
    "Local PostgreSQL did not start. Run npm run db:local in this checkout for diagnostics.",
  );
}
