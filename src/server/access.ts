import { createHmac, randomBytes } from "node:crypto";
import {
  passwordMin,
  passwordMax,
  passwordStrength,
} from "@/lesson/password-policy";
import { z } from "zod";
import { database } from "./db";
import { budget } from "./attempts";
import { AppError } from "./errors";
import { digest, matchesPassword, passwordHash } from "./passwords";
import {
  deliverLink,
  eligibleReviewer,
  invitedReviewer,
  localMail,
  localReview,
  mailReady,
  syntheticEmail,
  type MailPurpose,
} from "./mail";
import type { Prisma } from "@/generated/prisma/client";

export const emailInput = z.email().max(254).trim().toLowerCase();
export const newPassword = z.string().min(passwordMin).max(passwordMax);
async function newHash(password: string) {
  if (
    !newPassword.safeParse(password).success ||
    (await passwordStrength(password)) < 1
  )
    throw new AppError(
      "WEAK_PASSWORD",
      422,
      "Use 12–128 characters and a less predictable password. Try several unrelated words.",
    );
  return passwordHash(password);
}
export const accessInput = z.discriminatedUnion("operation", [
  z.strictObject({
    operation: z.literal("register"),
    email: emailInput,
    password: newPassword,
  }),
  z.strictObject({
    operation: z.literal("login"),
    email: emailInput,
    password: z.string().min(1).max(128),
  }),
  z.strictObject({
    operation: z.enum(["forgot", "resend"]),
    email: emailInput,
  }),
  z.strictObject({
    operation: z.literal("verify"),
    token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
  }),
  z.strictObject({
    operation: z.literal("reset"),
    token: z.string().regex(/^[A-Za-z0-9_-]{43}$/),
    password: newPassword,
  }),
]);
async function limit(operation: string, identity: string, maximum: number) {
  const store = database();
  const id = createHmac("sha256", process.env.AUTH_SECRET!)
    .update(identity)
    .digest("hex");
  if (
    !(await budget(store, "auth/global/" + operation, 180, 60000)) ||
    !(await budget(store, "auth/" + operation + "/" + id, maximum, 15 * 60000))
  )
    throw new AppError(
      "RATE_LIMIT",
      429,
      "Too many attempts. Try again in 15 minutes.",
    );
}
async function issueToken(
  tx: Prisma.TransactionClient,
  userId: string,
  purpose: MailPurpose,
) {
  const raw = randomBytes(32).toString("base64url");
  const data = {
    digest: digest(raw),
    expiresAt: new Date(Date.now() + (purpose === "reset" ? 30 : 1440) * 60000),
  };
  await tx.accessToken.upsert({
    where: { userId_purpose: { userId, purpose } },
    create: { userId, purpose, ...data },
    update: data,
  });
  return raw;
}
const generic = { accepted: true };
async function deliver(email: string, purpose: MailPurpose, token?: string) {
  if (!token) return;
  try {
    await deliverLink(email, purpose, token);
  } catch {
    console.warn("EDEN mail delivery failed", { purpose });
  }
}
export async function register(email: string, password: string) {
  await limit("register", email, 5);
  if (!mailReady())
    throw new AppError(
      "MAIL_UNAVAILABLE",
      503,
      "Email registration is awaiting configuration.",
    );
  if (
    (localReview() ? !eligibleReviewer(email) : !invitedReviewer(email)) ||
    (localMail() && !syntheticEmail(email))
  )
    throw new AppError(
      "LOCAL_ADDRESS",
      422,
      localReview()
        ? "Use a practice address ending in @eden.test."
        : "Registration is available to invited reviewers.",
    );
  const hash = await newHash(password);
  const token = await database().$transaction(async (tx) => {
    await tx.$queryRaw`SELECT pg_advisory_xact_lock(hashtextextended(${email},12))::text`;
    if (
      await tx.user.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
      })
    )
      return;
    const user = await tx.user.create({
      data: { email, credential: { create: { hash } } },
    });
    return issueToken(tx, user.id, "verify");
  });
  await deliver(email, "verify", token);
  return generic;
}
export async function login(email: string, password: string) {
  await limit("login", email, 8);
  const store = database();
  const user = await store.user.findFirst({
    where: { email: { equals: email, mode: "insensitive" } },
    include: { credential: true },
  });
  const hash = user?.credential?.hash;
  if (!(await matchesPassword(password, hash)) || !user || !hash)
    throw new AppError(
      "LOGIN_FAILED",
      401,
      "The email or password is incorrect.",
    );
  if (!user.emailVerified && !(localMail() && syntheticEmail(email)))
    throw new AppError(
      "VERIFY_EMAIL",
      403,
      "Verify your email before signing in.",
    );
  const token = randomBytes(32).toString("base64url"),
    expires = new Date(Date.now() + 7 * 86400000);
  await store.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id=${user.id} FOR UPDATE`;
    if (
      (await tx.passwordCredential.findUnique({ where: { userId: user.id } }))
        ?.hash !== hash
    )
      throw new AppError(
        "LOGIN_FAILED",
        401,
        "Sign in again with your current password.",
      );
    await tx.session.create({
      data: { userId: user.id, sessionToken: digest(token), expires },
    });
  });
  return { token, expires };
}
export async function requestLink(email: string, purpose: MailPurpose) {
  await limit(purpose, email, 4);
  if (!mailReady())
    throw new AppError(
      "MAIL_UNAVAILABLE",
      503,
      "Email delivery is awaiting configuration.",
    );
  const raw = await database().$transaction(async (tx) => {
    const user = await tx.user.findFirst({
      where: {
        email: { equals: email, mode: "insensitive" },
        credential: { isNot: null },
      },
    });
    if (!user || (purpose === "verify" && user.emailVerified)) return;
    return issueToken(tx, user.id, purpose);
  });
  await deliver(email, purpose, raw);
  return generic;
}
export async function consumeLink(
  raw: string,
  purpose: MailPurpose,
  password?: string,
) {
  await limit("redeem/" + purpose, digest(raw), 8);
  const store = database();
  const entry = await store.accessToken.findUnique({
    where: { digest: digest(raw) },
  });
  const invalid = () =>
    new AppError(
      "LINK_INVALID",
      400,
      "This link expired or has already been used. Request a new one.",
    );
  if (
    !entry ||
    entry.purpose !== purpose ||
    entry.expiresAt.getTime() <= Date.now()
  )
    throw invalid();
  const hash =
    purpose === "reset"
      ? await newHash(newPassword.parse(password))
      : undefined;
  return store.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id=${entry.userId} FOR UPDATE`;
    const used = await tx.accessToken.deleteMany({
      where: { digest: entry.digest, purpose, expiresAt: { gt: new Date() } },
    });
    if (used.count !== 1) throw invalid();
    if (hash) {
      await tx.passwordCredential.update({
        where: { userId: entry.userId },
        data: { hash },
      });
      await tx.session.deleteMany({ where: { userId: entry.userId } });
    }
    await tx.user.update({
      where: { id: entry.userId },
      data: { emailVerified: new Date() },
    });
    return generic;
  });
}

export async function changePassword(
  userId: string,
  current: string,
  password: string,
) {
  await limit("change", userId, 5);
  const db = database();
  const existing = await db.passwordCredential.findUnique({
    where: { userId },
  });
  if (!existing || !(await matchesPassword(current, existing.hash)))
    throw new AppError(
      "PASSWORD_MISMATCH",
      422,
      "Your current password does not match.",
    );
  if (current === password)
    throw new AppError(
      "PASSWORD_UNCHANGED",
      422,
      "Choose a different new password.",
    );
  const hash = await newHash(password);
  await db.$transaction(async (tx) => {
    await tx.$queryRaw`SELECT id FROM "User" WHERE id=${userId} FOR UPDATE`;
    const changed = await tx.passwordCredential.updateMany({
      where: { userId, hash: existing.hash },
      data: { hash },
    });
    if (!changed.count)
      throw new AppError(
        "CREDENTIAL_CHANGED",
        409,
        "Your password has changed. Sign in again.",
      );
    await tx.accessToken.deleteMany({ where: { userId, purpose: "reset" } });
    await tx.session.deleteMany({ where: { userId } });
  });
  return { changed: true };
}
