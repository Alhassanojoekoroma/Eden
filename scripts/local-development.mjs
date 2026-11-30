import { randomBytes } from "node:crypto";
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import pg from "pg";
import { parse } from "dotenv";
import { localVoiceEnv } from "./local-voice-env.mjs";

const action = process.argv[2] || "start";
if (!["setup", "start", "present", "fixture", "mail"].includes(action))
  throw Error("Use setup, start, present, fixture or mail.");
mkdirSync(".local", { recursive: true });
const path = ".local/development.env";
let local;
try {
  local = parse(readFileSync(path));
} catch (error) {
  if (error.code !== "ENOENT") throw error;
}
if (!local) {
  const pass = randomBytes(32).toString("hex");
  const url = "postgresql://eden_dev:" + pass + "@127.0.0.1:55439/eden_dev";
  local = {
    DATABASE_URL: url,
    DIRECT_URL: url,
    AUTH_URL: "http://localhost:3000",
    AUTH_SECRET: randomBytes(40).toString("hex"),
    EDEN_LOCAL_REVIEW: "true",
    EDEN_MAIL_MODE: "local",
    EDEN_PREVIEW_CONTENT: "true",
  };
  writeFileSync(
    path,
    Object.entries(local)
      .map(([key, value]) => key + "=" + value)
      .join("\n") + "\n",
    { flag: "wx", mode: 0o600 },
  );
}
const dev = new URL(local.DATABASE_URL);
if (
  dev.hostname !== "127.0.0.1" ||
  dev.port !== "55439" ||
  dev.pathname !== "/eden_dev" ||
  dev.username !== "eden_dev" ||
  local.DIRECT_URL !== dev.href ||
  local.AUTH_URL !== "http://localhost:3000"
)
  throw Error("Expected a dedicated loopback development database.");
const voice = localVoiceEnv();
const env = {
  ...process.env,
  ...local,
  ...voice,
  AUTH_URL: action === "present" ? "http://localhost:3001" : local.AUTH_URL,
  AUTH_GOOGLE_ID: "",
  AUTH_GOOGLE_SECRET: "",
  EDEN_TUTOR_PROVIDER: "static",
  EDEN_TTS_MODE: voice.EDEN_TTS_MODE || "device",
  EDEN_DEV_DB_HOST: "",
  NEXT_TELEMETRY_DISABLED: "1",
};
function run(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(process.execPath, args, {
      stdio: "inherit",
      env,
      windowsHide: true,
    });
    child.on("error", reject);
    child.on("exit", (code) =>
      code === 0
        ? resolve()
        : reject(Error("Local command exited with " + code)),
    );
  });
}
if (["setup", "start", "present"].includes(action)) {
  const { ensureLocalDatabase } = await import("./ensure-local-db.mjs");
  await ensureLocalDatabase();
  const qa = new URL(parse(readFileSync(".local/test.env")).DATABASE_URL);
  if (
    qa.hostname !== "127.0.0.1" ||
    qa.port !== dev.port ||
    qa.pathname !== "/eden_test" ||
    qa.username !== "eden_test"
  )
    throw Error("Start npm run db:local first.");
  qa.pathname = "/postgres";
  const admin = new pg.Client({
    connectionString: qa.href,
    connectionTimeoutMillis: 3000,
  });
  await admin.connect();
  try {
    const role = await admin.query(
      "SELECT 1 FROM pg_roles WHERE rolname='eden_dev'",
    );
    if (!role.rowCount)
      await admin.query(
        "CREATE ROLE eden_dev LOGIN PASSWORD " +
          pg.escapeLiteral(decodeURIComponent(dev.password)),
      );
    const existing = await admin.query(
      "SELECT pg_get_userbyid(datdba) AS owner FROM pg_database WHERE datname='eden_dev'",
    );
    if (!existing.rowCount)
      await admin.query("CREATE DATABASE eden_dev OWNER eden_dev");
    else if (existing.rows[0].owner !== "eden_dev")
      throw Error("An existing database has a different owner.");
  } finally {
    await admin.end();
  }
  await run(["node_modules/prisma/build/index.js", "migrate", "deploy"]);
  await run(["node_modules/tsx/dist/cli.mjs", "prisma/seed.ts"]);
}
if (action === "start" || action === "present")
  await run([
    "node_modules/next/dist/bin/next",
    action === "present" ? "start" : "dev",
    "--hostname",
    "127.0.0.1",
    "--port",
    action === "present" ? "3001" : "3000",
  ]);
else if (action === "fixture" || action === "mail")
  await run([
    "node_modules/tsx/dist/cli.mjs",
    action === "fixture" ? "scripts/local-account.ts" : "scripts/local-mail.ts",
    ...process.argv.slice(3),
  ]);
