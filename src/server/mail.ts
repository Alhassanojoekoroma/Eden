import {
  createCipheriv,
  createDecipheriv,
  createHmac,
  randomBytes,
} from "node:crypto";
import { promises as fs } from "node:fs";
import path from "node:path";
import { AppError } from "./errors";
import { authOrigin, loopback } from "./origin";

export type MailPurpose = "verify" | "reset";
export const syntheticEmail = (value: string) =>
  /@(eden\.test|[a-z0-9.-]+\.invalid|example\.(org|net|com))$/i.test(value);
export function invitedReviewer(email: string) {
  const allowed = (process.env.EDEN_REVIEWER_EMAILS || "")
    .split(",")
    .map((address) => address.trim().toLowerCase())
    .filter(Boolean);
  return allowed.includes(email.trim().toLowerCase());
}
export function eligibleReviewer(email: string) {
  return syntheticEmail(email) || invitedReviewer(email);
}
export function localReview() {
  const origin = authOrigin();
  return (
    process.env.EDEN_LOCAL_REVIEW === "true" &&
    !process.env.VERCEL &&
    Boolean(origin && loopback(origin))
  );
}
export function localMail() {
  return localReview() && process.env.EDEN_MAIL_MODE === "local";
}
export function mailReady() {
  return (
    localMail() ||
    (process.env.EDEN_MAIL_MODE === "resend" &&
      Boolean(
        process.env.MAIL_API_KEY && process.env.MAIL_FROM && authOrigin(),
      ))
  );
}
const key = () =>
  createHmac("sha256", process.env.AUTH_SECRET!)
    .update("EDEN local mail v1")
    .digest();
function mailPath(email: string, purpose: MailPurpose) {
  const id = createHmac("sha256", key())
    .update(email.toLowerCase())
    .digest("hex");
  return path.resolve(".local", "mail", id + "-" + purpose + ".box");
}
export async function deliverLink(
  email: string,
  purpose: MailPurpose,
  raw: string,
) {
  const origin = authOrigin();
  if (!origin)
    throw new AppError(
      "MAIL_UNAVAILABLE",
      503,
      "Email delivery is unavailable.",
    );
  const link =
    origin + (purpose === "reset" ? "/reset" : "/verify") + "#token=" + raw;
  if (localMail() && syntheticEmail(email)) {
    const target = mailPath(email, purpose);
    await fs.mkdir(path.dirname(target), { recursive: true, mode: 0o700 });
    const iv = randomBytes(12),
      cipher = createCipheriv("aes-256-gcm", key(), iv);
    const ciphertext = Buffer.concat([
      cipher.update(link, "utf8"),
      cipher.final(),
    ]);
    const tmp = target + "." + randomBytes(8).toString("hex");
    await fs.writeFile(
      tmp,
      Buffer.concat([iv, cipher.getAuthTag(), ciphertext]),
      { mode: 0o600 },
    );
    await fs.rename(tmp, target);
    return;
  }
  if (!mailReady() || localMail())
    throw new AppError(
      "MAIL_UNAVAILABLE",
      503,
      "Email delivery is unavailable.",
    );
  const response = await fetch("https://api.resend.com/emails", {
    method: "POST",
    redirect: "error",
    signal: AbortSignal.timeout(7000),
    headers: {
      Authorization: "Bearer " + process.env.MAIL_API_KEY,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      from: process.env.MAIL_FROM,
      to: [email],
      subject:
        purpose === "verify"
          ? "Verify your EDEN email"
          : "Reset your EDEN password",
      text:
        (purpose === "verify" ? "Verify your email" : "Choose a new password") +
        " using your private link:\n" +
        link +
        "\nIgnore this email if you did not request it.",
    }),
  });
  if (!response.ok) throw new Error("Email delivery unavailable");
}
// Used exclusively by the owner's local CLI and test process. No HTTP reader exists.
export async function readLocalLink(email: string, purpose: MailPurpose) {
  if (!localMail() || !syntheticEmail(email))
    throw Error("A local synthetic mailbox is required.");
  const sealed = await fs.readFile(mailPath(email, purpose));
  const cipher = createDecipheriv("aes-256-gcm", key(), sealed.subarray(0, 12));
  cipher.setAuthTag(sealed.subarray(12, 28));
  return Buffer.concat([
    cipher.update(sealed.subarray(28)),
    cipher.final(),
  ]).toString("utf8");
}
