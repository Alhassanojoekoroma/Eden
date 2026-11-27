import { config } from "dotenv";
import pg from "pg";
config({ path: [".env.local", ".env"], quiet: true });
const runtime = new URL(process.env.DATABASE_URL);
const direct = new URL(process.env.DIRECT_URL);
const loopback = (host) => ["localhost", "127.0.0.1", "[::1]"].includes(host);
const sameDatabase = runtime.pathname === direct.pathname;
const neonPair =
  direct.hostname.endsWith(".neon.tech") &&
  runtime.hostname.replace("-pooler.", ".") === direct.hostname;
const staging = process.env.EDEN_DB_TARGET === "staging";

if (!sameDatabase || process.env.VERCEL)
  throw Error(
    "Run EDEN database maintenance from the operator checkout with matching database URLs.",
  );

if (staging) {
  const branch = process.env.EDEN_STAGING_BRANCH_ID;
  const project = process.env.EDEN_STAGING_PROJECT_ID;
  if (
    !neonPair ||
    !branch?.startsWith("br-") ||
    !project ||
    !["require", "verify-full"].includes(direct.searchParams.get("sslmode")) ||
    process.env.EDEN_PREVIEW_CONTENT !== "true"
  )
    throw Error(
      "Select the verified Neon reviewer branch and enable preview content.",
    );
  const client = new pg.Client({
    connectionString: direct.href,
    connectionTimeoutMillis: 10000,
  });
  try {
    await client.connect();
    const { rows } = await client.query(
      "SELECT current_setting('neon.branch_id',true) AS branch, current_setting('neon.project_id',true) AS project",
    );
    if (rows[0]?.branch !== branch || rows[0]?.project !== project)
      throw Error(
        "The connected Neon database does not match the requested reviewer branch.",
      );
  } finally {
    await client.end();
  }
  console.log("Verified reviewer staging database identity.");
} else {
  const origin = new URL(process.env.AUTH_URL);
  const local =
    loopback(runtime.hostname) &&
    loopback(direct.hostname) &&
    ["/eden_test", "/eden_dev"].includes(direct.pathname);
  const development =
    neonPair && direct.hostname === process.env.EDEN_DEV_DB_HOST;
  if (!loopback(origin.hostname) || !(local || development))
    throw Error(
      "Choose the EDEN development branch or isolated loopback database before running database writes.",
    );
  console.log("Verified development database target.");
}
