import { config } from "dotenv";
import { createInterface } from "node:readline/promises";
import { Writable } from "node:stream";
import { database } from "../src/server/db";
import { emailInput, newPassword, register } from "../src/server/access";
import { localMail, syntheticEmail } from "../src/server/mail";
config({ path: [".env.local", ".env"], quiet: true });
await import("./" + "check-local-db.mjs");
const email = emailInput.parse(process.argv[2] || "reviewer@eden.test");
if (
  !localMail() ||
  !syntheticEmail(email) ||
  process.env.NODE_ENV === "production"
)
  throw Error("Run only in an explicitly enabled local reviewer environment.");
let password = process.env.EDEN_FIXTURE_PASSWORD;
if (!password) {
  if (!process.stdin.isTTY)
    throw Error("Use an interactive terminal to enter a private password.");
  process.stdout.write(
    "Choose a practice password (at least 12 characters, hidden): ",
  );
  const silent = new Writable({
    write(_chunk, _enc, done) {
      done();
    },
  });
  const prompt = createInterface({
    input: process.stdin,
    output: silent,
    terminal: true,
  });
  try {
    password = await prompt.question("");
  } finally {
    prompt.close();
    process.stdout.write("\n");
  }
}
try {
  await register(email, newPassword.parse(password));
  console.log(
    "Fixture request processed. Sign in locally using the chosen practice address and password.",
  );
} finally {
  await database().$disconnect();
}
