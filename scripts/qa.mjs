import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { spawn } from "node:child_process";
import { parse } from "dotenv";
const local = parse(readFileSync(".local/test.env"));
const url = new URL(local.DATABASE_URL);
if (
  url.hostname !== "127.0.0.1" ||
  url.pathname !== "/eden_test" ||
  local.AUTH_URL !== "http://127.0.0.1:3215" ||
  local.AUTH_GOOGLE_ID !== "eden-oidc-fixture" ||
  local.DIRECT_URL !== local.DATABASE_URL
)
  throw Error("Use npm run db:local to initialise isolated QA.");
const env = {
  ...process.env,
  ...local,
  EDEN_LOCAL_REVIEW: "true",
  EDEN_MAIL_MODE: "local",
  EDEN_TUTOR_PROVIDER: "static",
  EDEN_TTS_MODE: "device",
  // Next also loads .env.local. Keep any paid provider keys out of QA.
  ELEVENLABS_API_KEY: "",
  EDEN_VISION_API_KEY: "",
  NEXT_TELEMETRY_DISABLED: "1",
};
const check = process.argv[2];
if (check === "email-server") {
  env.AUTH_URL = "http://127.0.0.1:3216";
  env.AUTH_GOOGLE_ID = "";
  env.AUTH_GOOGLE_SECRET = "";
}
const commands = {
  build: ["node_modules/next/dist/bin/next", "build"],
  // EDEN opened on a different port while Auth.js still points to the first.
  "alternate-server": [
    "node_modules/next/dist/bin/next",
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    "3217",
  ],
  "email-server": [
    "node_modules/next/dist/bin/next",
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    "3216",
  ],
  migrate: ["node_modules/prisma/build/index.js", "migrate", "deploy"],
  seed: ["node_modules/tsx/dist/cli.mjs", "prisma/seed.ts"],
  integration: [
    "node_modules/tsx/dist/cli.mjs",
    "--test",
    "--test-concurrency=1",
    "tests/integration/*.test.ts",
  ],
  server: [
    "node_modules/next/dist/bin/next",
    "start",
    "-H",
    "127.0.0.1",
    "-p",
    "3215",
  ],
  browser: [
    "node_modules/@playwright/test/cli.js",
    "test",
    ...process.argv.slice(3),
  ],
};
if (!commands[check]) throw Error("Unknown QA command");
if (check === "server")
  env.NODE_OPTIONS = [
    process.env.NODE_OPTIONS,
    "--import=" + pathToFileURL(resolve("tests/oidc-fixture.mjs")).href,
  ]
    .filter(Boolean)
    .join(" ");
const child = spawn(process.execPath, commands[check], {
  env,
  stdio: "inherit",
  windowsHide: true,
});
for (const sig of ["SIGTERM", "SIGINT"])
  process.once(sig, () => child.kill(sig));
child.on("exit", (code) => process.exit(code ?? 1));
