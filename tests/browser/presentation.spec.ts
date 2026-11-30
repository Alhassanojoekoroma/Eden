import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { database } from "../../src/server/db";
import { courses } from "../../src/server/study-library";
import type { Lesson } from "../../src/lesson/contracts";

const db = database();
const local = new URL(process.env.DATABASE_URL!);
if (
  local.hostname !== "127.0.0.1" ||
  !["/eden_test", "/eden_dev"].includes(local.pathname)
)
  throw Error("Requires an isolated local database");
const users: string[] = [];
test.afterAll(async () => {
  await db.user.deleteMany({ where: { email: { in: users } } });
  await db.$disconnect();
});
async function enrolled(
  ctx: BrowserContext,
  origin: string,
  track: string,
  subject: string,
  topic: string,
) {
  const email = randomUUID() + "@eden.test",
    password = randomUUID();
  users.push(email);
  for (const operation of ["register", "login"])
    expect(
      (
        await ctx.request.post(origin + "/api/v1/access", {
          headers: { Origin: origin },
          data: { operation, email, password },
        })
      ).ok(),
    ).toBe(true);
  expect(
    (
      await ctx.request.put(origin + "/api/v1/me/profile", {
        headers: { Origin: origin },
        data: {
          trackCode: track,
          subjectCode: subject.toLowerCase(),
          topicId: topic,
          consent: true,
          experience: "REVISING",
        },
      })
    ).ok(),
  ).toBe(true);
}
async function answer(page: Page, l: Lesson, key: string) {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  switch (l.widgetType) {
    case "entry":
      await page.getByLabel(l.label, { exact: false }).fill(key);
      break;
    case "abacus":
      for (const [i, d] of [...key].entries())
        if (l.start[i] !== d)
          await page.locator(".place-columns select").nth(i).selectOption(d);
      break;
    case "balance":
      await button("Change the left side only").click();
      await expect(page.getByText(/Changing only the left side/)).toBeVisible();
      await button("Subtract " + l.offset + " from both sides").click();
      await button("Divide both sides by " + l.coefficient).click();
      break;
    case "choice":
      await button(
        l.options[
          l.optionIds ? l.optionIds.indexOf(key) : l.options.indexOf(key)
        ],
      ).click();
      break;
    case "sequence":
      for (const i of key.split(",")) await button(l.tokens[Number(i)]).click();
      break;
    case "graph":
      for (const point of key.split("|")) {
        const [x, y] = point.split(",");
        for (const [axis, v] of [
          ["x", x],
          ["y", y],
        ]) {
          const slider = page.getByRole("slider", {
            name: axis + " coordinate",
          });
          await slider.focus();
          await slider.press("Home");
          const min = Number(await slider.getAttribute("min"));
          for (let n = min; n < Number(v); n++)
            await slider.press("ArrowRight");
        }
        await button("Mark point").click();
      }
      break;
    default:
      throw Error("Unexpected demo widget " + l.widgetType);
  }
}
for (const id of [
  "npse-place-value",
  "npse-sentence-builder",
  "npse-life-and-energy",
  "bece-linear-equations",
  "wassce-quadratic-roots",
]) {
  test("presentation pathway " + id, async ({ context, page, baseURL }) => {
    test.setTimeout(150000);
    const course = courses.find((f) => f.lesson.id === "course-" + id)!;
    const steps = course.rubric.course!.steps;
    await enrolled(
      context,
      baseURL!,
      course.track,
      course.subject,
      course.topicId,
    );
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.setViewportSize({
      width:
        id === "npse-place-value" || id === "npse-life-and-energy" ? 320 : 1100,
      height: 760,
    });
    await page.goto(
      "/subjects/" + course.subject.toLowerCase().replaceAll(" ", "-"),
    );
    await page
      .getByRole("button", { name: new RegExp(course.lesson.title) })
      .click();
    await page.getByRole("button", { name: "Start", exact: true }).click();
    await expect(page).toHaveURL(/\/lesson\//);
    const attempt = new URL(page.url()).pathname.split("/").pop()!;
    for (const [index, step] of steps.entries()) {
      await expect(
        page.getByRole("heading", { name: step.lesson.prompt, exact: true }),
      ).toBeVisible();
      if (index === 0) {
        expect(
          await page.evaluate(
            () => document.documentElement.scrollWidth <= innerWidth,
          ),
        ).toBe(true);
        await page.screenshot({
          path: ".local/demo-" + id + ".png",
          fullPage: true,
        });
      }
      if (index === 2) {
        await expect(page.getByText("Progress waiting to sync")).toHaveCount(0);
        await page.reload();
      }
      await answer(page, step.lesson, step.rubric.expected[0]);
      await page.getByRole("button", { name: "Check", exact: true }).click();
      await expect(
        page.getByText(step.rubric.explanation, { exact: true }),
      ).toBeVisible();
      if (index < steps.length - 1)
        await page
          .getByRole("button", { name: "Continue", exact: true })
          .click();
    }
    await expect(
      page.getByText(course.rubric.course!.recap, { exact: true }),
    ).toBeVisible();
    await expect
      .poll(
        async () =>
          (await db.attempt.findUnique({ where: { id: attempt } }))?.score,
      )
      .toBe(1);
    const stored = await db.attempt.findUniqueOrThrow({
      where: { id: attempt },
      include: { events: true },
    });
    expect(stored.submissions).toBe(steps.length);
    expect(stored.events.filter((e) => e.kind === "check")).toHaveLength(
      steps.length,
    );
    expect(errors).toEqual([]);
  });
}

test("an offline reload restores a checked fraction, retries in the same tab and records exactly one completion", async ({
  context,
  page,
  baseURL,
}) => {
  await enrolled(
    context,
    baseURL!,
    "NPSE",
    "Mathematics",
    "npse-mathematics-fractions",
  );
  await page.goto(
    "/practice?subject=mathematics&topic=npse-mathematics-fractions",
  );
  await page
    .getByRole("article")
    .filter({ hasText: "Simplify 18/24 to lowest terms." })
    .getByRole("button", { name: "Open" })
    .click();
  const fraction = page.getByRole("textbox", {
    name: "Fraction in lowest terms",
  });
  await expect(
    page.getByRole("button", { name: "Check", exact: true }),
  ).toBeDisabled();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await expect
    .poll(() => page.evaluate(() => !!navigator.serviceWorker.controller))
    .toBe(true);
  const id = new URL(page.url()).pathname.split("/").pop()!;
  await context.setOffline(true);
  await fraction.fill("6/8");
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Try again", exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(fraction).toHaveValue("6/8");
  await page.getByRole("button", { name: "Try again", exact: true }).click();
  await fraction.fill("3/4");
  await page.getByRole("button", { name: "Check", exact: true }).dblclick();
  await expect(
    page.getByRole("link", { name: "Continue", exact: true }),
  ).toBeEnabled();
  expect(
    (await db.attempt.findUniqueOrThrow({ where: { id } })).submissions,
  ).toBe(0);
  await context.setOffline(false);
  await expect
    .poll(
      async () =>
        (await db.attempt.findUniqueOrThrow({ where: { id } })).submissions,
    )
    .toBe(2);
  const a = await db.attempt.findUniqueOrThrow({
    where: { id },
    include: { events: true, lessonVersion: { include: { lesson: true } } },
  });
  expect(a.score).toBe(1);
  expect(a.events.filter((e) => e.kind === "check")).toHaveLength(2);
  const mastery = await db.mastery.findUniqueOrThrow({
    where: {
      userId_topicId: {
        userId: a.userId,
        topicId: a.lessonVersion.lesson.topicId,
      },
    },
  });
  expect([mastery.completions, mastery.independentWins]).toEqual([1, 0]);
  await page.reload();
  await expect(page.locator(".lesson-feedback .good")).toBeVisible();
});
test("mixed practice can resume and restart and the revision mock withholds explanations until submission", async ({
  context,
  page,
  baseURL,
}) => {
  await enrolled(
    context,
    baseURL!,
    "WASSCE",
    "Chemistry",
    "wassce-chemistry-balancing-equations",
  );
  await page.goto("/practice?subject=chemistry");
  await page.getByRole("button", { name: "Start set", exact: true }).click();
  const steps = courses.find((c) => c.lesson.id === "mix-wassce-chemistry")!
    .rubric.course!.steps;
  await answer(page, steps[0].lesson, steps[0].rubric.expected[0]);
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByText("Progress waiting to sync")).toHaveCount(0);
  await page.getByRole("button", { name: "Exit lesson" }).click();
  await page.goto("/practice?subject=chemistry");
  await page.getByRole("link", { name: "Resume set" }).click();
  await expect(
    page.getByRole("heading", { name: steps[1].lesson.prompt, exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Restart set" }).click();
  await expect(
    page.getByRole("heading", { name: steps[0].lesson.prompt, exact: true }),
  ).toBeVisible();
  await page.goto("/mocks");
  await page.getByRole("button", { name: "Start revision mock" }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  const path = new URL(page.url()).pathname;
  const view = await (await context.request.get("/api/v1" + path)).json();
  expect(view.items).toHaveLength(4);
  expect(JSON.stringify(view)).not.toMatch(
    /"rubric"|"expected"|"explanation"|reviewHref/,
  );
  await page.getByRole("button", { name: "Flag for review" }).click();
  await page.getByRole("button", { name: "Review all questions" }).click();
  await expect(
    page.getByRole("button", { name: /Question 1 · Flagged/ }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Submit mock" }).click();
  await expect(
    page.getByRole("heading", { name: "Mock result" }),
  ).toBeVisible();
  await page.locator(".review-item summary").first().click();
  await page.getByRole("link", { name: "Review this topic" }).first().click();
  await expect(page.locator(".path-node[aria-pressed=true]")).toContainText(
    "Quadratic roots and their graph",
  );
});

test("a newer server revision replaces a rejected local check and keeps mastery unchanged", async ({
  page,
  context,
  baseURL,
}) => {
  await enrolled(context, baseURL!, "BECE", "Mathematics", "bece-geometry");
  const start = await context.request.post(baseURL + "/api/v1/attempts", {
    headers: { Origin: baseURL! },
    data: {
      lessonVersionId: "lesson-bece-angles-001-v1",
      mode: "PRACTICE",
      key: randomUUID(),
    },
  });
  const { id } = await start.json();
  await page.goto("/lesson/" + id);
  await expect(page.getByLabel("Missing angle")).toBeVisible();
  const saved = await context.request.post(
    baseURL + "/api/v1/attempts/" + id + "/events",
    {
      headers: { Origin: baseURL! },
      data: {
        expectedRevision: 0,
        eventId: randomUUID(),
        action: { kind: "edit", value: "37" },
      },
    },
  );
  expect(saved.ok()).toBe(true);
  await page.getByLabel("Missing angle").fill("50");
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Use saved version" }),
  ).toBeVisible();
  await expect(page.getByLabel("Missing angle")).toHaveValue("37");
  await page.getByRole("button", { name: "Use saved version" }).click();
  expect(
    (await db.attempt.findUniqueOrThrow({ where: { id } })).completedAt,
  ).toBeNull();
  await expect(
    page.getByRole("link", { name: "Continue", exact: true }),
  ).toHaveCount(0);
});
test("all three subject catalogues match the database-backed course counts and private review has no public route", async ({
  page,
  context,
  baseURL,
}) => {
  for (const track of ["NPSE", "BECE", "WASSCE"]) {
    const list = courses.filter(
      (c) => c.track === track && c.lesson.id.startsWith("course-"),
    );
    const first = list[0];
    await enrolled(context, baseURL!, track, first.subject, first.topicId);
    await page.goto("/subjects");
    for (const subject of new Set(list.map((c) => c.subject))) {
      const count = list.filter((c) => c.subject === subject).length;
      const tile = page
        .locator(".subject-tile")
        .filter({ has: page.getByText(subject, { exact: true }) });
      await expect(tile).toContainText(
        count + " " + (count === 1 ? "lesson" : "lessons"),
      );
    }
  }
  expect(
    (
      await context.request.get(
        "/docs/eden-handoff/EDEN_NPSE_SOURCE_REVIEW.json",
      )
    ).status(),
  ).toBe(404);
});

test("queued learning waits through an account switch and resumes for its owner", async ({
  page,
  context,
  baseURL,
}) => {
  await enrolled(context, baseURL!, "BECE", "Mathematics", "bece-geometry");
  const ownerCookies = await context.cookies();
  const start = await context.request.post(baseURL + "/api/v1/attempts", {
    headers: { Origin: baseURL! },
    data: {
      lessonVersionId: "lesson-bece-angles-001-v1",
      mode: "PRACTICE",
      key: randomUUID(),
    },
  });
  const { id } = await start.json();
  await page.goto("/lesson/" + id);
  await page.route("**/events", (route) =>
    route.fulfill({
      status: 503,
      contentType: "application/json",
      body: JSON.stringify({
        code: "SERVICE_UNAVAILABLE",
        message: "Sync temporarily unavailable.",
      }),
    }),
  );
  await page.getByLabel("Missing angle").fill("50");
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.getByText("Sync temporarily unavailable.")).toBeVisible();
  await enrolled(context, baseURL!, "NPSE", "English", "npse-verbs");
  const other = await context.newPage();
  await other.goto("/home");
  await expect(
    other.getByRole("heading", { name: "My learning" }),
  ).toBeVisible();
  await expect(other.getByText("Progress waiting to sync")).toHaveCount(0);
  await page.unroute("**/events");
  await page.evaluate(() => window.dispatchEvent(new Event("online")));
  expect(
    (await context.request.get(baseURL + "/api/v1/attempts/" + id)).status(),
  ).toBe(404);
  expect(
    (await db.attempt.findUniqueOrThrow({ where: { id } })).completedAt,
  ).toBeNull();
  await page.close();
  await context.clearCookies();
  await context.addCookies(ownerCookies);
  await other.goto("/home");
  await expect
    .poll(
      async () => (await db.attempt.findUniqueOrThrow({ where: { id } })).score,
    )
    .toBe(1);
  expect(
    await db.attemptEvent.count({ where: { attemptId: id, kind: "check" } }),
  ).toBe(1);
});
