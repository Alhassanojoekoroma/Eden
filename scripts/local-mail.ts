import { config } from "dotenv";
import { spawn } from "node:child_process";
import { readLocalLink } from "../src/server/mail";
config({ path: [".env.local", ".env"], quiet: true });
const [email, purpose] = process.argv.slice(2);
if (!email || !["verify", "reset"].includes(purpose))
  throw Error("Usage: npm run mail:open -- learner@eden.test verify|reset");
const link = await readLocalLink(email, purpose as "verify" | "reset");
if (new URL(link).origin !== new URL(process.env.AUTH_URL!).origin)
  throw Error("Unexpected local origin");
const [command, args] =
  process.platform === "win32"
    ? (["rundll32.exe", ["url.dll,FileProtocolHandler", link]] as const)
    : process.platform === "darwin"
      ? (["open", [link]] as const)
      : (["xdg-open", [link]] as const);
const child = spawn(command, [...args], {
  stdio: "ignore",
  detached: true,
  windowsHide: true,
});
child.unref();
console.log("Opened the private local message in your browser.");
