import { config } from "dotenv";
config({ path: [".env.local", ".env"], quiet: true });
const runtime = new URL(process.env.DATABASE_URL),
  direct = new URL(process.env.DIRECT_URL),
  origin = new URL(process.env.AUTH_URL);
const loopback = (host) => ["localhost", "127.0.0.1", "[::1]"].includes(host);
const local =
  loopback(runtime.hostname) &&
  loopback(direct.hostname) &&
  ["/eden_test", "/eden_dev"].includes(direct.pathname);
const development =
  direct.hostname.endsWith(".neon.tech") &&
  direct.hostname === process.env.EDEN_DEV_DB_HOST &&
  runtime.hostname.replace("-pooler.", ".") === direct.hostname;
if (
  !loopback(origin.hostname) ||
  process.env.VERCEL ||
  runtime.pathname !== direct.pathname ||
  !(local || development)
)
  throw Error(
    "Choose the EDEN development branch or isolated loopback database before running database writes.",
  );
console.log("Verified development database target.");
