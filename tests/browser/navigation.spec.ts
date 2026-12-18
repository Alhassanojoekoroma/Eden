import { test as base, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { mkdirSync } from "node:fs";
import { database } from "../../src/server/db";

const qa = new URL(process.env.DATABASE_URL!);
if (qa.hostname !== "127.0.0.1" || qa.pathname !== "/eden_test")
  throw Error("Loopback QA required");
const db = database();
const evidence = "tests/evidence/navigation";
mkdirSync(evidence, { recursive: true });

const test = base.extend<{
  learner: { email: string; password: string };
  originCheck: void;
}>({
  learner: async ({}, run) => {
    const email = randomUUID() + "@eden.test";
    try {
      await run({ email, password: randomUUID() + randomUUID() });
    } finally {
      await db.user.deleteMany({ where: { email } });
    }
  },
  originCheck: [
    async ({ page, context, baseURL }, use, info) => {
      const origin = new URL(baseURL!).origin;
      const escapes: string[] = [],
        errors: string[] = [],
        traffic: string[] = [];
      await context.route("**/*", (route) => {
        const url = new URL(route.request().url());
        if (url.origin === origin) return route.continue();
        escapes.push(url.origin + url.pathname);
        return route.abort();
      });
      page.on("framenavigated", (frame) => {
        if (
          frame === page.mainFrame() &&
          /^https?:/.test(frame.url()) &&
          new URL(frame.url()).origin !== origin
        )
          escapes.push(new URL(frame.url()).origin);
      });
      context.on("page", () => escapes.push("unexpected new tab"));
      page.on("pageerror", (error) => errors.push(error.message));
      page.on("response", (response) => {
        const url = new URL(response.url());
        if (
          response.request().isNavigationRequest() ||
          response.request().method() !== "GET"
        )
          traffic.push(
            [
              response.request().method(),
              url.origin + url.pathname,
              response.status(),
            ].join(" "),
          );
      });
      await use();
      await info.attach("EDEN navigation responses", {
        body: traffic.join("\n"),
        contentType: "text/plain",
      });
      expect(escapes).toEqual([]);
      expect(errors).toEqual([]);
    },
    { auto: true },
  ],
});
test.afterAll(async () => {
  await db.$disconnect();
});

async function credentials(
  page: Page,
  learner: { email: string; password: string },
  button: string,
) {
  await expect(page.getByRole("button", { name: button, exact: true })).toBeEnabled();
  await page.getByLabel("Email", { exact: true }).fill(learner.email);
  await page.getByLabel("Password", { exact:true }).fill(learner.password);
  if (button === "Create account") await page.getByLabel("Confirm password",{exact:true}).fill(learner.password);
  await page.getByRole("button", { name: button, exact: true }).click();
}

async function gradeSample(page: Page, value: string) {
  await page.getByRole("textbox", { name: "Missing angle" }).fill(value);
  const checked = page.waitForResponse(
    (r) =>
      new URL(r.url()).pathname === "/api/v1/sample" &&
      r.request().method() === "POST" &&
      r.request().postDataJSON().event.action.kind === "check",
  );
  await page.getByRole("button", { name: "Check", exact: true }).click();
  expect((await checked).status()).toBe(200);
}

for (const [width, origin] of [
  [1100, "http://127.0.0.1:3215"],
  [320, "http://localhost:3215"],
  [390, "http://127.0.0.1:3217"],
] as const) {
  test.describe(width + "px on " + origin, () => {
    test.use({
      baseURL: origin,
      viewport: { width, height: width === 1100 ? 800 : 740 },
      isMobile: width < 400,
      hasTouch: width < 400,
    });

    test("guest opens the actual sample, refreshes, finishes, goes back and restarts", async ({
      page,
      context,
    }) => {
      await page.goto("/sample/complete"); // A URL alone cannot claim a result.
      await expect(page).toHaveURL(origin + "/sample");
      await page.goto("/");
      const sample = page.getByRole("link", { name: "Try a sample lesson" });
      await expect(sample).toHaveCount(1);
      await sample.click();
      await expect(page).toHaveURL(origin + "/sample");
      await expect(
        page.getByRole("heading", { name: "Find the missing angle." }),
      ).toBeVisible();
      const drawing = page.locator(".angle-drawing path");
      const readPaths = () =>
        drawing.evaluateAll((paths) =>
          paths.map((path) => path.getAttribute("d")),
        );
      const clientPaths = await readPaths();
      expect(clientPaths.length).toBeGreaterThan(0);
      expect((await context.request.get("/api/v1/me/profile")).status()).toBe(
        401,
      );
      await gradeSample(page, "40");
      await expect(page.getByText(/full turn/i).first()).toBeVisible();
      await page.reload();
      await expect(
        page.getByRole("textbox", { name: "Missing angle" }),
      ).toHaveValue("40");
      // A hard reload uses server-rendered SVG. It must match the client navigation.
      expect(await readPaths()).toEqual(clientPaths);
      if (width === 320)
        await page.screenshot({ path: evidence + "/guest-angle-320.png" });
      await gradeSample(page, "50");
      const next = page.getByRole("link", { name: "Continue", exact: true });
      await next.click();
      await expect(page).toHaveURL(origin + "/sample/complete");
      await expect(
        page.getByRole("heading", { name: "Sample complete." }),
      ).toBeVisible();
      await page.goBack();
      await expect(page).toHaveURL(origin + "/sample");
      await expect(
        page.getByRole("textbox", { name: "Missing angle" }),
      ).toHaveValue("50");
      await page.goForward();
      await page.reload();
      await expect(
        page.getByText("You finished Angles around a point."),
      ).toBeVisible();
      if (width === 1100)
        await page.screenshot({
          path: evidence + "/guest-complete-desktop.png",
        });
      await page.getByRole("button", { name: "Try the sample again" }).click();
      await expect(page).toHaveURL(origin + "/sample");
      await expect(
        page.getByRole("textbox", { name: "Missing angle" }),
      ).toHaveValue("");
      expect((await context.request.get("/api/v1/me/profile")).status()).toBe(
        401,
      );
    });

    test("signed-in continuation returns through onboarding, home, roadmap, tutor and the saved lesson", async ({
      page,
      learner,
    }) => {
      await page.goto("/");
      await page.getByRole("link", { name: "Try a sample lesson" }).click();
      // The landing demo has a “Missing angle” field too. Wait for the lesson before filling it.
      await expect(page).toHaveURL(origin + "/sample");
      await expect(page.locator("main.room")).toBeVisible();
      await gradeSample(page, "50");
      await page.getByRole("link", { name: "Continue", exact: true }).click();
      await page
        .getByRole("link", { name: "Sign in for saved practice" })
        .click();
      await expect(page).toHaveURL(
        origin + "/signin?next=%2Fsample%2Fcomplete",
      );
      await page.getByRole("link", { name: "Create an account" }).click();
      await credentials(page, learner, "Create account");
      await expect(
        page.getByRole("heading", {
          name: "Which exam are you preparing for?",
        }),
      ).toBeVisible();
      await page.getByRole("button", { name: /^BECE/ }).click();
      const forward = page.getByRole("button", {
        name: "Continue",
        exact: true,
      });
      await forward.click();
      const subject = page.getByRole("checkbox", {name:"Mathematics",exact:true});
      await subject.check();
      await page.reload();
      await expect(subject).toBeChecked();
      if (width === 390)
        await page.screenshot({ path: evidence + "/onboarding-390.png" });
      await page.goBack();
      await expect(page.getByRole("button", { name: /^BECE/ })).toHaveAttribute(
        "aria-pressed",
        "true",
      );
      await page.goForward();
      await expect(subject).toBeChecked();
      await page.getByRole("checkbox", { name: /I agree/ }).check();
      const profile = page.waitForResponse(
        (r) =>
          r.request().method() === "PUT" &&
          new URL(r.url()).pathname === "/api/v1/me/profile",
      );
      await page.getByRole("button", { name: "Save and continue" }).click();
      expect((await profile).status()).toBe(200);
      await expect(page).toHaveURL(origin + "/sample/complete");
      await page
        .getByRole("button", { name: "Practise this lesson with the tutor" })
        .click();
      const answer = page.getByRole("textbox", { name: "Missing angle" });
      await expect(answer).toBeVisible();
      const attempt = new URL(page.url());
      expect(attempt.origin).toBe(origin);
      expect(attempt.pathname).toMatch(/^\/lesson\/[\w-]+$/);
      await answer.fill("40");
      await page
        .getByRole("button", { name: "Exit lesson", exact: true })
        .click();
      await expect(page).toHaveURL(attempt.href + "/overview");
      await expect(page.getByRole("link", {name:"Resume exercise"})).toBeVisible();
      await page.getByRole("link", { name: "EDEN home", exact: true }).click();
      await page.getByRole("link", { name: "Try a sample lesson" }).click();
      await expect(page).toHaveURL(origin + "/sample");
      await expect(answer).toHaveValue("50");
      await page.getByRole("link", { name: "Continue", exact: true }).click();
      await expect(page).toHaveURL(origin + "/sample/complete");
      await expect(
        page.getByRole("button", {
          name: "Practise this lesson with the tutor",
        }),
      ).toBeVisible();
      await page.getByRole("link", { name: "EDEN home", exact: true }).click();
      await page
        .getByRole("link", { name: "Continue learning", exact: true })
        .click();
      await expect(page).toHaveURL(origin + "/home");
      await page
        .getByRole("link", { name: "Resume lesson", exact: true })
        .click();
      await expect(page).toHaveURL(attempt.href);
      await expect(answer).toHaveValue("40");
      await page.getByRole("button", { name: "Exit lesson" }).click();
      await expect(page).toHaveURL(attempt.href + "/overview");
      await page.getByRole("link", {name:/Subject roadmap/}).click();
      await expect(page).toHaveURL(/\/subjects\/mathematics\?lesson=/);
      await page.getByRole("link", { name: "Continue", exact: true }).click();
      await expect(page).toHaveURL(attempt.href);
      await page.reload();
      await expect(answer).toHaveValue("40");
      await page.getByRole("button", { name: "Ask EDEN tutor" }).click();
      await expect(
        page.getByRole("complementary", { name: "Tutor questions" }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Close tutor" }).click();
      await answer.fill("50");
      await page.getByRole("button", { name: "Check", exact: true }).click();
      await expect(page.locator(".lesson-feedback .good")).toBeVisible();
      if (width === 320)
        await page.screenshot({ path: evidence + "/saved-lesson-320.png" });
      await page.getByRole("link", { name: "Continue", exact: true }).click();
      await expect(page).toHaveURL(/\/subjects\/mathematics\?after=/);
      await expect(page.getByText(/1 completed/)).toBeVisible();
      const saved = await db.attempt.findFirstOrThrow({
        where: {
          id: attempt.pathname.split("/").at(-1),
          user: { email: learner.email },
        },
      });
      expect(saved.score).toBe(1);
      expect(saved.completedAt).toBeTruthy();
    });
  });
}

test("expired lesson sign-in restores the same private attempt and its unsent answer", async ({
  page,
  learner,
  baseURL,
}) => {
  await page.goto("/signup");
  await credentials(page, learner, "Create account");
  await page.getByRole("button", { name: /^BECE/ }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByRole("checkbox", { name: "Mathematics", exact: true }).check();
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.getByRole("button", { name: "Save and continue" }).click();
  await page.getByRole("button", { name: "Start lesson", exact: true }).click();
  const answer = page.getByRole("textbox", { name: "Missing angle" });
  await expect(answer).toBeVisible();
  const attempt = new URL(page.url());
  await db.session.updateMany({
    where: { user: { email: learner.email } },
    data: { expires: new Date(Date.now() - 1000) },
  });
  await answer.fill("47");
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await page.getByRole("link", { name: "Sign in again" }).click();
  await expect(page).toHaveURL(
    baseURL + "/signin?next=" + encodeURIComponent(attempt.pathname),
  );
  await credentials(page, learner, "Sign in");
  await expect(page).toHaveURL(attempt.href);
  await expect(answer).toHaveValue("47");
  for (const denied of [
    "https://other.invalid/home",
    "//other.invalid/sample",
    "/unrelated-product",
  ]) {
    await page.goto("/signin?next=" + encodeURIComponent(denied));
    await expect(page).toHaveURL(baseURL + "/home");
    await expect(
      page.getByRole("heading", { name: "My learning" }),
    ).toBeVisible();
  }
  await page.goto("/lesson/unavailable-attempt");
  await expect(
    page.getByRole("heading", { name: "Lesson unavailable." }),
  ).toBeVisible();
});

test("expired onboarding resumes the selected subjects before returning to the requested roadmap", async ({
  page,
  learner,
  baseURL,
}) => {
  await page.goto("/signup?next=%2Fsubjects%2Fmathematics");
  await credentials(page, learner, "Create account");
  await page.getByRole("button", { name: /^BECE/ }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const subject = page.getByRole("checkbox", { name: "Mathematics", exact: true });
  const science = page.getByRole("checkbox", { name: "Science", exact: true });
  const consent = page.getByRole("checkbox", { name: /I agree/ });
  await subject.check();
  await science.check();
  await consent.check();
  await db.session.updateMany({
    where: { user: { email: learner.email } },
    data: { expires: new Date(Date.now() - 1000) },
  });
  await page.getByRole("button", { name: "Save and continue" }).click();
  await page.getByRole("link", { name: "Sign in again" }).click();
  await credentials(page, learner, "Sign in");
  await expect(subject).toBeChecked();
  await expect(science).toBeChecked();
  await consent.check();
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page).toHaveURL(baseURL + "/subjects/mathematics");
  await expect(
    page.getByRole("heading", { name: "Mathematics" }),
  ).toBeVisible();
});

test.describe("stale Auth.js port", () => {
  const origin = "http://127.0.0.1:3217";
  test.use({ baseURL: origin });
  test("Google callback mismatch recovers inside EDEN and the email form remains available", async ({
    page,
    context,
  }) => {
    await page.goto("/signin");
    await expect(
      page.getByText(/Use email to sign in on this address/),
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: "Continue with Google" }),
    ).toHaveCount(0);
    const route =
      "/api/auth/signin?callbackUrl=" +
      encodeURIComponent("https://other.invalid/");
    const response = await context.request.get(route, { maxRedirects: 0 });
    expect(response.status()).toBe(303);
    expect(response.headers().location).toBe("/signin?error=OriginMismatch");
    await page.goto(route);
    await expect(page).toHaveURL(origin + "/signin?error=OriginMismatch");
    await expect(
      page.getByRole("button", { name: "Sign in", exact: true }),
    ).toBeVisible();
    for (const other of ["http://127.0.0.1:3215", "https://other.invalid"]) {
      const denied = await context.request.post("/api/v1/sample", {
        headers: { Origin: other },
        data: {},
      });
      expect(denied.status()).toBe(403);
    }
  });
});
