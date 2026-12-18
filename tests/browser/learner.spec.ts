import { test, expect, devices, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { mkdirSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { database } from "../../src/server/db";
declare global {
  interface Window {
    edenSpeechChecks?: string[];
  }
}

const db = database(),
  origin = "http://127.0.0.1:3215",
  shots = "tests/evidence";
if (new URL(process.env.DATABASE_URL!).pathname !== "/eden_test")
  throw Error("Dedicated QA database required");
mkdirSync(shots, { recursive: true });
const users: string[] = [];
test.afterAll(async () => {
  await db.user.deleteMany({ where: { email: { in: users } } });
  await db.$disconnect();
});
function identity() {
  const id = randomUUID();
  const email = id + "@eden-test.invalid";
  users.push(email);
  return { sub: id, email };
}
async function oauth(
  page: Page,
  who: ReturnType<typeof identity>,
  option?: "deny" | "unverified" | "bad-state",
  start = "/signin",
) {
  await page.route("https://accounts.google.com/**", async (route) => {
    const entry = new URL(route.request().url());
    const callback = new URL(entry.searchParams.get("redirect_uri")!);
    expect(callback.origin).toBe(origin);
    expect(entry.searchParams.get("client_id")).toBe("eden-oidc-fixture");
    for (const name of ["nonce", "state", "code_challenge"])
      expect(entry.searchParams.get(name)).toBeTruthy();
    callback.searchParams.set(
      "state",
      option === "bad-state" ? "invalid" : entry.searchParams.get("state")!,
    );
    if (option === "deny") callback.searchParams.set("error", "access_denied");
    else
      callback.searchParams.set(
        "code",
        Buffer.from(
          JSON.stringify({
            ...who,
            nonce: entry.searchParams.get("nonce"),
            challenge: entry.searchParams.get("code_challenge"),
            verified: option !== "unverified",
          }),
        ).toString("base64url"),
      );
    await route.fulfill({ status: 302, headers: { location: callback.href } });
  });
  await page.goto(start);
  await page.getByRole("button", { name: "Continue with Google" }).click();
}
async function enroll(page: Page, track = "BECE", subject = "mathematics") {
  await expect(page).toHaveURL(/onboarding/);
  await page.getByRole("button", { name: new RegExp("^" + track) }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const deselect = page.getByRole("button", { name: "Deselect all", exact: true });
  if (await deselect.isEnabled()) await deselect.click();
  await page.getByRole("checkbox", { name: new RegExp("^" + subject + "$", "i") }).check();
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(
    page.getByRole("heading", { name: "My learning" }),
  ).toBeVisible();
}
test("new Google OIDC identity, onboarding, graphical retry and progress on a fresh session", async ({
  page,
  browser,
  context,
}) => {
  const who = identity();
  await oauth(page, who);
  await enroll(page);
  await page.getByRole("button", { name: "Start lesson", exact: true }).click();
  const answer = page.getByRole("textbox", { name: "Missing angle" });
  await expect(answer).toBeVisible();
  const path = new URL(page.url()).pathname,
    attemptId = path.split("/").at(-1)!;
  await page.screenshot({ path: shots + "/angle-desktop.png" });
  await page.setViewportSize({ width: 320, height: 680 });
  await expect(page.getByRole("heading")).toHaveCount(1);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: shots + "/angle-mobile.png" });
  const axe = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(axe.violations.map((v) => v.id)).toEqual([]);
  await answer.focus();
  await page.keyboard.type("40");
  await page.keyboard.press("Enter");
  await expect(page.getByText("Which marked sectors can you add before finding the missing angle?")).toBeVisible();
  await expect(page.getByTestId("tutor-pointer")).toBeVisible();
  await expect(page.locator('[data-ring="full-turn-arc"]')).toBeVisible();
  await page.screenshot({ path: shots + "/angle-hint-mobile.png" });
  await expect(page.getByTestId("tutor-overlay")).toHaveCount(0);
  await page.getByRole("button", { name: "Replay hint" }).click();
  await expect(page.getByTestId("tutor-pointer")).toBeVisible();
  await answer.fill("50");
  await expect(page.getByTestId("tutor-overlay")).toHaveCount(0);
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.locator(".lesson-feedback .good")).toBeVisible();
  await page.screenshot({ path: shots + "/angle-correct-mobile.png" });
  await expect(page.getByText(/360° − 310° = 50°/)).toBeVisible();
  await page.getByRole("button", { name: "Hide explanation" }).click();
  await expect(page.getByText(/360° − 310° = 50°/)).toBeHidden();
  await page.getByRole("button", { name: "Why?" }).click();
  await expect(page.getByText(/360° − 310° = 50°/)).toBeVisible();
  await page.getByRole("link", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL(/\/subjects\/mathematics\?after=/);
  await page.reload();
  await expect(page.locator(".path-node.completed")).toHaveCount(1);
  await page.goto("/home");
  await expect(page.getByText(/1 completed · 0 correct/)).toBeVisible();
  const row = await db.attempt.findUniqueOrThrow({
    where: { id: attemptId },
    include: { events: true },
  });
  expect([row.score, row.hintCount, row.submissions]).toEqual([1, 1, 2]);
  expect(row.events.filter((e) => ["check", "unmatched_wrong"].includes(e.kind))).toHaveLength(2);
  const secondary = await browser.newContext({ baseURL: origin });
  const other = await secondary.newPage();
  await oauth(other, identity());
  await enroll(other);
  expect(
    (await secondary.request.get("/api/v1/attempts/" + attemptId)).status(),
  ).toBe(404);
  expect(
    (
      await secondary.request.post(
        "/api/v1/attempts/" + attemptId + "/events",
        {
          headers: { Origin: origin },
          data: {
            eventId: randomUUID(),
            expectedRevision: row.revision,
            action: { kind: "hint" },
          },
        },
      )
    ).status(),
  ).toBe(404);
  await secondary.close();
  await page.getByText("Menu", { exact: true }).click();
  await page.getByRole("link", { name: "Account", exact: true }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(page).toHaveURL(origin + "/");
  expect((await context.request.get("/api/v1/me/progress")).status()).toBe(401);
  const fresh = await browser.newContext({ baseURL: origin });
  const again = await fresh.newPage();
  await oauth(again, who);
  await expect(again.getByText(/1 completed · 0 correct/)).toBeVisible();
  expect(
    await db.account.count({
      where: { provider: "google", providerAccountId: who.sub },
    }),
  ).toBe(1);
  await fresh.close();
});
test("Google consent returns to the requested subject through first-time onboarding", async ({
  page,
}) => {
  const path = "/subjects/mathematics";
  await oauth(page, identity(), undefined, path);
  await expect(page).toHaveURL(
    origin + "/onboarding?next=" + encodeURIComponent(path),
  );
  await page.getByRole("button", { name: /^BECE/ }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByRole("checkbox", { name: "Mathematics", exact: true }).check();
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page).toHaveURL(origin + path);
  await expect(
    page.getByRole("heading", { name: "Mathematics" }),
  ).toBeVisible();
});

test("sign-in cancellation, invalid callback state, unverified email and unsafe linking", async ({
  browser,
}) => {
  const existing = identity();
  await db.user.create({ data: { email: existing.email } });
  for (const option of [
    "deny",
    "bad-state",
    "unverified",
    "existing",
  ] as const) {
    const ctx = await browser.newContext({ baseURL: origin }),
      page = await ctx.newPage();
    await oauth(
      page,
      option === "existing" ? existing : identity(),
      option === "existing" ? undefined : option,
    );
    await expect(page).toHaveURL(
      (url) =>
        url.origin === origin &&
        url.pathname === "/signin" &&
        url.searchParams.has("error"),
    );
    expect((await ctx.request.get("/api/v1/me/profile")).status()).toBe(401);
    await ctx.close();
  }
});
test("consent, exam isolation, replay, revoked sessions and strict request bodies", async ({
  page,
  context,
}) => {
  await oauth(page, identity());
  await expect(page).toHaveURL(/onboarding/);
  expect((await context.request.get("/api/v1/me/progress")).status()).toBe(403);
  await enroll(page);
  await page.getByRole("link", { name: "Practice", exact: true }).click();
  await page.getByRole("link", { name: "Question bank", exact: true }).click();
  const geometry = page
    .getByRole("article")
    .filter({ hasText: "Angles around a point" });
  await geometry
    .getByRole("combobox", { name: "Mode", exact: true })
    .first()
    .selectOption("EXAM");
  await geometry.getByRole("button", { name: "Open", exact: true }).click();
  await expect(page.getByRole("button", { name: "Submit exam" })).toBeVisible();
  const id = new URL(page.url()).pathname.split("/").pop(),
    url = "/api/v1/attempts/" + id + "/events";
  const e = {
    eventId: randomUUID(),
    expectedRevision: 0,
    action: { kind: "hint" },
  };
  const post = (data: unknown, site = origin) =>
    context.request.post(url, { headers: { Origin: site }, data });
  expect((await post(e)).status()).toBe(403);
  expect((await post({ ...e, mode: "LEARN" })).status()).toBe(422);
  expect((await post(e, "https://other.invalid")).status()).toBe(403);
  const answer = page.getByLabel("Missing angle", { exact: true });
  await answer.fill("40");
  await expect
    .poll(
      async () =>
        (await (await context.request.get("/api/v1/attempts/" + id)).json())
          .state.answer,
    )
    .toBe("40");
  await page.reload();
  await expect(answer).toHaveValue("40");
  await expect(page.getByText(/full turn\.|Try again\.|Good\./)).toHaveCount(0);
  await page.getByRole("button", { name: "Submit exam" }).click();
  await expect(
    page.getByText("Exam submitted. Review your answer."),
  ).toBeVisible();
  await page.goto("/onboarding");
  await page.getByRole("button", { name: "Withdraw consent" }).click();
  await page.getByRole("button", { name: "Withdraw and sign out" }).click();
  await expect(page).toHaveURL(origin + "/");
  expect((await context.request.get("/api/v1/me/progress")).status()).toBe(401);
});

test("fractions and English run through the learner catalogue and save separate progress", async ({
  page,
}) => {
  await oauth(page, identity());
  await enroll(page, "NPSE", "mathematics");
  await page.getByRole("button", { name: "Start lesson", exact: true }).click();
  await page.getByRole("button", { name: "Shade part 1" }).click();
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.getByText("Which number tells you how many equal parts to shade?")).toBeVisible();
  await page.getByRole("button", { name: "Shade part 3" }).click();
  await page.getByRole("button", { name: "Shade part 4" }).click();
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await page.getByRole("link", { name: "Continue", exact: true }).click();
  for (const [track, wrong, right] of [
    ["NPSE", "go", "goes"],
    ["WASSCE", "are", "is"],
  ]) {
    await page.getByRole("link", { name: "Home", exact:true }).click();
    await page.getByRole("link", { name: "Change track" }).click();
    await enroll(page, track, "english");
    await page
      .getByRole("button", { name: "Start lesson", exact: true })
      .click();
    await page.getByRole("button", { name: wrong, exact: true }).click();
    await page.getByRole("button", { name: "Check", exact: true }).click();
    await expect(page.getByTestId("tutor-pointer")).toBeVisible();
    await page.getByRole("button", { name: right, exact: true }).click();
    await page.getByRole("button", { name: "Check", exact: true }).click();
    await page.getByRole("link", { name: "Continue", exact: true }).click();
  }
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Saved progress" }),
  ).toBeVisible();
  await expect(
    page.getByText("10 XP · 1 completed · 0 correct on the first try without hints"),
  ).toHaveCount(1);
  const progress = await (await page.request.get("/api/v1/me/progress")).json();
  expect(
    progress.mastery.filter(
      (m: { completions: number }) => m.completions === 1,
    ),
  ).toHaveLength(3);
});

test("slow script delivery enables input only when the first answer can be recorded", async ({
  page,
}) => {
  let allowScripts!: () => void;
  const gate = new Promise<void>((resolve) => {
    allowScripts = resolve;
  });
  await page.route(/\/_next\/static\/.*\.js(?:\?|$)/, async (route) => {
    await gate;
    await route.continue();
  });
  try {
    await page.goto("/sample", { waitUntil: "commit" });
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(
      page.getByRole("textbox", { name: "Missing angle" }),
    ).toBeDisabled();
  } finally {
    allowScripts();
  }
  const answer = page.getByRole("textbox", { name: "Missing angle" });
  await answer.fill("40");
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.getByText("Which marked sectors can you add before finding the missing angle?")).toBeVisible();
});

test("minimal lesson layout at phone, tablet, desktop and enlarged text", async ({
  page,
}) => {
  await page.goto("/sample");
  for (const width of [320, 375, 768, 1100, 1280]) {
    await page.setViewportSize({ width, height: 740 });
    await expect(page.locator("main h1")).toHaveCount(1);
    await expect(page.locator(".lesson-actions .button")).toHaveCount(1);
    await expect(page.locator(".caption,.room h2")).toHaveCount(0);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    const box = await page
      .getByRole("button", { name: "Increase angle" })
      .boundingBox();
    expect(box!.width).toBeGreaterThanOrEqual(44);
    expect(box!.height).toBeGreaterThanOrEqual(44);
  }
  await page.setViewportSize({ width: 320, height: 740 });
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("touch interaction, optional speech and a learner interrupt on an emulated Android phone", async ({
  browser,
}) => {
  const context = await browser.newContext({
    ...devices["Pixel 5"],
    baseURL: origin,
    viewport: { width: 320, height: 640 },
  });
  await context.addInitScript(() => {
    const log: string[] = [];
    Object.assign(window, { edenSpeechChecks: log });
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: {
        resume: () => {},
        pause: () => {},
        speak: (line: SpeechSynthesisUtterance) => log.push(line.text),
        cancel: () => log.push("stopped"),
      },
    });
  });
  try {
    const page = await context.newPage();
    const cdp = await context.newCDPSession(page);
    await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });
    await page.goto("/sample");
    await page.getByRole("button", { name: "Inspect 60 degrees" }).tap();
    await expect(
      page.getByRole("button", { name: "Inspect 60 degrees" }),
    ).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("button", { name: "Enable tutor voice" }).tap();
    const input = page.getByRole("textbox", { name: "Missing angle" });
    await input.fill("40");
    await page.getByRole("button", { name: "Check", exact: true }).tap();
    const expectedHint = "Which marked sectors can you add before finding the missing angle?";
    await expect(page.getByText(expectedHint)).toBeVisible({ timeout: 20000 });
    const logs = () => page.evaluate(() => window.edenSpeechChecks ?? []);
    await expect.poll(logs, { timeout: 20000 }).toContain(expectedHint);
    await page.getByRole("button", { name: "Pause hint" }).tap();
    await expect(page.getByTestId("tutor-overlay")).toHaveCount(0);
    await expect.poll(logs).toContain("stopped");
    await page.getByRole("button", { name: "Mute tutor" }).tap();
    await page.getByRole("button", { name: "Replay hint" }).tap();
    await expect(page.getByTestId("tutor-pointer")).toBeVisible();
    await input.fill("50");
    await expect(page.getByTestId("tutor-pointer")).toHaveCount(0);
    await page.getByRole("button", { name: "Check", exact: true }).tap();
    await expect(
      page.getByRole("link", { name: "Continue", exact: true }),
    ).toBeVisible();
    expect(
      (await logs()).filter((x) => x === expectedHint),
    ).toHaveLength(1);
  } finally {
    await context.close();
  }
});
test("unsaved sample, reduced motion, interrupted delivery and accessible captions", async ({
  page,
  context,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 568 });
  await page.goto("/");
  await expect(
    page.getByRole("link", { name: "Try a sample lesson" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Try a sample lesson" }).click();
  const input = page.getByLabel("Missing angle", { exact: true });
  await input.fill("40");
  await context.setOffline(true);
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Your answer is still here.",
  );
  await expect(input).toHaveValue("40");
  await context.setOffline(false);
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect(page.getByText("Which marked sectors can you add before finding the missing angle?")).toBeVisible();
  await expect(page.locator('[data-ring="full-turn-arc"]')).toBeVisible();
  const pointer = page.getByTestId("tutor-pointer");
  await expect(pointer).toBeVisible();
  expect(await pointer.evaluate((node) => getComputedStyle(node).transitionDuration)).toBe("0s");
  await input.fill("50");
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.getByRole("link", { name: "Continue" })).toBeVisible();
  expect((await context.request.get("/api/v1/me/progress")).status()).toBe(401);
});
