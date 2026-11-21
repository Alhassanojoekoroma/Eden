import EmbeddedPostgres from "embedded-postgres";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { randomBytes } from "node:crypto";
import { parse } from "dotenv";
import pg from "pg";

const dir = resolve(".local");
mkdirSync(dir, { recursive: true });
const envPath = resolve(dir, "test.env");
if (!existsSync(envPath)) {
  const password = randomBytes(24).toString("hex");
  const url =
    "postgresql://eden_test:" + password + "@127.0.0.1:55439/eden_test";
  writeFileSync(
    envPath,
    [
      "DATABASE_URL=" + url,
      "DIRECT_URL=" + url,
      "AUTH_URL=http://127.0.0.1:3215",
      "AUTH_SECRET=" + randomBytes(40).toString("hex"),
      "EDEN_PREVIEW_CONTENT=true",
      "EDEN_TUTOR_PROVIDER=static",
      "AUTH_GOOGLE_ID=eden-oidc-fixture",
      "AUTH_GOOGLE_SECRET=" + randomBytes(32).toString("hex"),
    ].join("\n") + "\n",
    { mode: 0o600, flag: "wx" },
  );
}
const url = new URL(parse(readFileSync(envPath)).DATABASE_URL);
if (
  url.hostname !== "127.0.0.1" ||
  url.pathname !== "/eden_test" ||
  url.port !== "55439"
)
  throw Error("Expected dedicated loopback QA database.");
const client = new pg.Client({
  connectionString: url.href,
  connectionTimeoutMillis: 1000,
});
try {
  await client.connect();
  await client.end();
  console.log("EDEN test database is already running.");
} catch {
  const databaseDir = resolve(dir, "pg");
  const server = new EmbeddedPostgres({
    databaseDir,
    user: url.username,
    password: url.password,
    port: 55439,
    persistent: true,
    authMethod: "scram-sha-256",
    initdbFlags: ["--encoding=UTF8", "--locale=C"],
    postgresFlags: ["-c", "listen_addresses=127.0.0.1"],
    onLog: () => {},
    onError: () => {},
  });
  if (!existsSync(resolve(databaseDir, "PG_VERSION")))
    await server.initialise();
  await server.start();
  const admin = server.getPgClient();
  await admin.connect();
  try {
    if (
      !(
        await admin.query("SELECT 1 FROM pg_database WHERE datname=$1", [
          "eden_test",
        ])
      ).rowCount
    )
      await server.createDatabase("eden_test");
  } finally {
    await admin.end();
  }
  console.log(
    "EDEN test PostgreSQL ready on 127.0.0.1:55439. Keep this process open during QA.",
  );
  const stop = async () => {
    await server.stop();
    process.exit(0);
  };
  process.once("SIGTERM", stop);
  process.once("SIGINT", stop);
}
