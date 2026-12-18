import { test as base, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { database } from "../../src/server/db";
export const db = database();
const databaseUrl = new URL(process.env.DATABASE_URL!);
if (
  databaseUrl.hostname !== "127.0.0.1" ||
  databaseUrl.pathname !== "/eden_test"
)
  throw Error("Isolated test database required.");
export const test = base.extend<{ student: string }>({
  student: async ({ context, baseURL }, runFixture) => {
    const email = randomUUID() + "@eden.test",
      password = randomUUID() + "Aa7!",
      headers = { origin: baseURL! };
    try {
      // No synthetic browser run should spend the site's voice allowance.
      await context.route("**/api/tts", (route) =>
        route.fulfill({ status: 503, json: { error: "device_speech_only" } }),
      );
      for (const operation of ["register", "login"])
        expect(
          (
            await context.request.post("/api/v1/access", {
              headers,
              data: { operation, email, password },
            })
          ).ok(),
        ).toBeTruthy();
      expect(
        (
          await context.request.put("/api/v1/me/profile", {
            headers,
            data: {
              trackCode: "BECE",
              subjectCode: "mathematics",
              topicId: "bece-geometry",
              experience: "REVISING",
              consent: true,
              audioEnabled: false,
            },
          })
        ).ok(),
      ).toBeTruthy();
      await context.addInitScript(() =>
        localStorage.setItem(
          "eden.voiceGuide.v1",
          JSON.stringify({ enabled: false }),
        ),
      );
      await runFixture(
        (await db.user.findUniqueOrThrow({ where: { email } })).id,
      );
    } finally {
      await db.user.deleteMany({ where: { email } });
    }
  },
});
test.afterAll(() => db.$disconnect());
