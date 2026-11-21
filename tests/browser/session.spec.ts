import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { digest } from "../../src/server/passwords";
import { database } from "../../src/server/db";
const origin = "http://127.0.0.1:3215";
if (new URL(process.env.DATABASE_URL!).pathname !== "/eden_test")
  throw Error("Dedicated QA database required");

test("expired database sessions cannot open account records or the learner home", async ({
  context,
  page,
}) => {
  const db = database();
  const user = await db.user.create({ data: {} });
  const token = randomUUID();
  try {
    await db.session.create({
      data: {
        userId: user.id,
        sessionToken: digest(token),
        expires: new Date(Date.now() + 60000),
      },
    });
    await context.addCookies([
      {
        url: origin,
        name: "authjs.session-token",
        value: token,
        httpOnly: true,
        sameSite: "Lax",
      },
    ]);
    expect((await context.request.get("/api/v1/me/profile")).status()).toBe(
      200,
    );
    await db.session.update({
      where: { sessionToken: digest(token) },
      data: { expires: new Date(Date.now() - 1000) },
    });
    expect((await context.request.get("/api/v1/me/profile")).status()).toBe(
      401,
    );
    await page.goto("/home");
    await expect(page).toHaveURL(/\/signin$/);
    await expect(
      page.getByRole("button", { name: "Continue with Google" }),
    ).toBeVisible();
  } finally {
    await db.user.delete({ where: { id: user.id } });
    await db.$disconnect();
  }
});
