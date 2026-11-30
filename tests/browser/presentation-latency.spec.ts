import { test, expect } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { writeFileSync } from "node:fs";
import { database } from "../../src/server/db";

test("measures click to rendered feedback on desktop and phone", async ({
  page,
  context,
}) => {
  test.setTimeout(150000);
  const db = database();
  if (new URL(process.env.DATABASE_URL!).pathname !== "/eden_test")
    throw Error("Requires local QA");
  const email = randomUUID() + "@eden.test",
    password = randomUUID();
  const origin = "http://127.0.0.1:3215";
  const post = (path: string, data: unknown) =>
    context.request.post(origin + path, { headers: { Origin: origin }, data });
  const samples: number[] = [];
  try {
    for (const operation of ["register", "login"])
      expect(
        (await post("/api/v1/access", { operation, email, password })).ok(),
      ).toBe(true);
    expect(
      (
        await context.request.put(origin + "/api/v1/me/profile", {
          headers: { Origin: origin },
          data: {
            trackCode: "NPSE",
            subjectCode: "english",
            topicId: "npse-verbs",
            experience: "REVISING",
            consent: true,
          },
        })
      ).ok(),
    ).toBe(true);
    for (let i = 0; i < 21; i++) {
      if (i === 0 || i === 10)
        await page.setViewportSize({
          width: i === 0 ? 1100 : 320,
          height: 740,
        });
      const start = await post("/api/v1/attempts", {
        lessonVersionId: "lesson-npse-verbs-001-v2",
        mode: "PRACTICE",
        key: randomUUID(),
      });
      expect(start.ok()).toBe(true);
      const { id } = await start.json();
      await page.goto("/lesson/" + id);
      await page.getByRole("button", { name: "goes", exact: true }).click();
      if (i === 20)
        await page.route("**/events", async (route) => {
          if (route.request().postDataJSON().action.kind === "check")
            await new Promise((r) => setTimeout(r, 3000));
          await route.continue();
        });
      const saved = page.waitForResponse(
        (r) =>
          r.url().endsWith("/events") &&
          r.request().postDataJSON()?.action.kind === "check",
      );
      const elapsed = await page.evaluate(
        () =>
          new Promise<number>((resolve, reject) => {
            const button = document.querySelector<HTMLButtonElement>(
              ".lesson-actions [type=submit]",
            )!;
            const start = performance.now();
            const limit = setTimeout(() => {
              observer.disconnect();
              reject(Error("Feedback timeout"));
            }, 10000);
            const observer = new MutationObserver(() => {
              if (!document.querySelector(".lesson-feedback .good")) return;
              observer.disconnect();
              requestAnimationFrame(() =>
                requestAnimationFrame(() => {
                  clearTimeout(limit);
                  resolve(performance.now() - start);
                }),
              );
            });
            observer.observe(document.querySelector(".lesson-feedback")!, {
              childList: true,
              subtree: true,
            });
            button.click();
          }),
      );
      samples.push(elapsed);
      expect((await saved).ok()).toBe(true);
      if (i === 20 && process.env.EDEN_BENCH_BASELINE !== "true")
        expect(elapsed).toBeLessThanOrEqual(200);
    }
    const sorted = samples.slice(0, 20).sort((a, b) => a - b);
    const stats = {
      samplesMs: samples,
      medianMs: (sorted[9] + sorted[10]) / 2,
      p95Ms: sorted[18],
      delayedMs: samples[20],
    };
    const phase =
      process.env.EDEN_BENCH_BASELINE === "true" ? "before" : "after";
    writeFileSync(
      ".local/presentation-latency-" + phase + ".json",
      JSON.stringify(stats, null, 2),
    );
    console.log(phase, stats);
    if (phase === "after") expect(stats.p95Ms).toBeLessThanOrEqual(200);
  } finally {
    await db.user.deleteMany({ where: { email } });
    await db.$disconnect();
  }
});
