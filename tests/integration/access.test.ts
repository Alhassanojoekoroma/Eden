import { test, after } from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import {
  register,
  login,
  requestLink,
  consumeLink,
} from "../../src/server/access";
import { database } from "../../src/server/db";
import { readLocalLink } from "../../src/server/mail";
import { digest } from "../../src/server/passwords";
const db = database(),
  email = randomUUID() + "@eden.test",
  pw = randomUUID() + randomUUID();
if (new URL(process.env.DATABASE_URL!).pathname !== "/eden_test")
  throw Error("Isolated QA required");
after(async () => {
  await db.user.deleteMany({ where: { email } });
  await db.$disconnect();
});
test("email registration, local verification, password reset, single use and session revocation", async () => {
  await register(email, pw);
  const login1 = await login(email, pw);
  const user = await db.user.findUniqueOrThrow({
    where: { email },
    include: { credential: true },
  });
  assert.ok(user.credential?.hash.startsWith("scrypt:"));
  assert.notEqual(user.credential!.hash, pw);
  assert.ok(
    await db.session.findUnique({
      where: { sessionToken: digest(login1.token) },
    }),
  );
  assert.equal(
    await db.session.count({ where: { sessionToken: login1.token } }),
    0,
  );
  const token = async (p: "verify" | "reset") =>
    new URLSearchParams(
      new URL(await readLocalLink(email, p)).hash.slice(1),
    ).get("token")!;
  const v = await token("verify");
  await consumeLink(v, "verify");
  await assert.rejects(consumeLink(v, "verify"), { code: "LINK_INVALID" });
  assert.deepEqual(
    await requestLink(randomUUID() + "@eden.test", "reset"),
    await requestLink(email, "reset"),
  );
  const next = randomUUID() + randomUUID(),
    reset = await token("reset");
  assert.equal(await db.accessToken.count({ where: { digest: reset } }), 0);
  const changes = await Promise.allSettled([
    consumeLink(reset, "reset", next),
    consumeLink(reset, "reset", next),
  ]);
  assert.equal(changes.filter((c) => c.status === "fulfilled").length, 1);
  assert.equal(await db.session.count({ where: { userId: user.id } }), 0);
  await assert.rejects(login(email, pw), { code: "LOGIN_FAILED" });
  await login(email, next);
  await requestLink(email, "reset");
  const expired = await token("reset");
  await db.accessToken.update({
    where: { digest: digest(expired) },
    data: { expiresAt: new Date(0) },
  });
  await assert.rejects(consumeLink(expired, "reset", pw), {
    code: "LINK_INVALID",
  });
});
test("registration cannot attach a password to an existing OAuth identity and repeated guesses are limited", async () => {
  const other = randomUUID() + "@eden.test";
  const u = await db.user.create({
    data: {
      email: other,
      accounts: {
        create: {
          provider: "google",
          providerAccountId: randomUUID(),
          type: "oidc",
        },
      },
    },
  });
  try {
    await register(other, pw);
    assert.equal(
      await db.passwordCredential.count({ where: { userId: u.id } }),
      0,
    );
    for (let i = 0; i < 8; i++)
      await assert.rejects(login(other, pw), { code: "LOGIN_FAILED" });
    await assert.rejects(login(other, pw), { code: "RATE_LIMIT" });
  } finally {
    await db.user.delete({ where: { id: u.id } });
  }
});
