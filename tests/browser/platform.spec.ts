import { test, expect, type Page } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { database } from "../../src/server/db";
import { mkdirSync } from "node:fs";
import AxeBuilder from "@axe-core/playwright";
const db = database(),
  created: string[] = [];
if (new URL(process.env.DATABASE_URL!).pathname !== "/eden_test")
  throw Error("Isolated QA only");
const shots = "tests/evidence";
mkdirSync(shots, { recursive: true });
test.afterAll(async () => {
  await db.user.deleteMany({ where: { email: { in: created } } });
  await db.$disconnect();
});
async function signup(page: Page) {
  const email = randomUUID() + "@eden.test",
    password = randomUUID() + randomUUID();
  created.push(email);
  await page.goto("/");
  await page.getByRole("link", { name: "Get started" }).click();
  await expect(page.getByRole("button", {name:"Create account",exact:true})).toBeEnabled();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password", { exact: true }).fill(password);
  await page.getByRole("button", { name: "Create account" }).click();
  await expect(page).toHaveURL(/onboarding/);
  return { email, password };
}
async function enroll(
  page: Page,
  track: string,
  subject: string,
  also?: string,
) {
  await page.getByRole("button", { name: new RegExp("^" + track) }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByRole("checkbox", { name:new RegExp("^"+subject+"$","i") }).check();
  if (also)
    await page.getByRole("checkbox", { name: also, exact: true }).check();
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(
    page.getByRole("heading", { name: "My learning" }),
  ).toBeVisible();
}
test("email-first WASSCE learner selects subjects, uses a live roadmap and resumes a stored result", async ({
  page,
  browser,
}) => {
  const user = await signup(page);
  await enroll(page, "WASSCE", "english", "Science");
  await expect(page.locator(".subject-tile")).toHaveCount(2);
  await page.screenshot({ path: shots + "/student-home.png" });
  await page.locator(".subject-tile").filter({ hasText: "English" }).click();
  await expect(page.locator(".path-node.current")).toHaveCount(1);
  await expect(page.locator(".path-node.upcoming")).toHaveCount(6);
  await expect(
    page.getByRole("button", { name: "Start", exact: true }),
  ).toBeVisible();
  await page.screenshot({
    path: shots + "/english-roadmap.png",
    animations: "disabled",
  });
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(page.locator("[data-scene=subject-word]")).toHaveText(
    "the supervisor",
  );
  await page
    .getByRole("button", { name: "are", exact: true })
    .dragTo(page.locator("[data-eden-drop=word]"));
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(
    page.getByText("Which subject must the missing word agree with?"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Ask EDEN tutor" }).click();
  await expect(page.getByText("Lesson guide · authored hints")).toBeVisible();
  await page.getByLabel("Your question").fill("Why doesn't this fit?");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByTestId("tutor-pointer")).toBeVisible();
  await page.screenshot({ path: shots + "/english-tutor.png" });
  await page.getByRole("button", { name: "is", exact: true }).click();
  await expect(page.getByTestId("tutor-overlay")).toHaveCount(0);
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.locator(".lesson-feedback .good")).toBeVisible();
  await page.getByText("Practise reading aloud", { exact: true }).click();
  await page.evaluate(() => {
    class Reading {
      onresult?: (e: unknown) => void;
      onend?: () => void;
      start() {
        this.onresult?.({
          results: [
            [
              {
                transcript:
                  "Neither the assistants nor the supervisor are available today",
              },
            ],
          ],
        });
        this.onend?.();
      }
      stop() {
        this.onend?.();
      }
      abort() {}
    }
    Object.defineProperty(window, "SpeechRecognition", {
      value: Reading,
      configurable: true,
    });
  });
  await page.getByRole("button", { name: "Read into microphone" }).click();
  await page.getByRole("button", { name: "Check words" }).click();
  await expect(page.getByText("Try again from “is”.")).toBeVisible();
  await page
    .getByLabel("Your words", { exact: true })
    .fill("Neither the assistants nor the supervisor is available today.");
  await page.getByRole("button", { name: "Check words" }).click();
  await expect(page.getByText("Your words match the sentence.")).toBeVisible();
  await page.getByRole("link", { name: "Continue", exact: true }).click();
  await page.getByText("More", { exact: true }).click();
  await page.getByRole("link", { name: "Account", exact: true }).click();
  await page.getByRole("button", { name: "Sign out" }).click();
  const fresh = await browser.newContext({ baseURL: "http://127.0.0.1:3215" });
  try {
    const again = await fresh.newPage();
    await again.goto("/signin");
    await again.getByLabel("Email", { exact: true }).fill(user.email);
    await again.getByLabel("Password", { exact: true }).fill(user.password);
    await again.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(
      again.getByRole("heading", { name: "My learning" }),
    ).toBeVisible();
    await again.locator(".subject-tile").filter({ hasText: "English" }).click();
    await expect(again.locator(".path-node.completed")).toHaveCount(1);
    await expect(again.locator(".path-node.current")).toContainText(
      "Build a contrast",
    );
    await again.locator(".path-node.current").focus();
    await again.keyboard.press("ArrowUp");
    await expect(
      again.getByRole("link", { name: "Review result" }),
    ).toBeVisible();
  } finally {
    await fresh.close();
  }
});
test("a science learner can use editable speech input, interrupt the guide and complete another subject", async ({
  page,
}) => {
  await signup(page);
  await enroll(page, "NPSE", "science", "English");
  await page.getByRole("button", { name: "Start lesson", exact: true }).click();
  await page
    .getByRole("button", { name: "Leaf", exact: true })
    .dragTo(page.locator("[data-eden-drop=label]"));
  await page.getByRole("button", { name: "Ask EDEN tutor" }).click();
  await page.evaluate(() => {
    Object.defineProperty(window, "SpeechRecognition", {
      configurable: true,
      value: undefined,
    });
    Object.defineProperty(window, "webkitSpeechRecognition", {
      configurable: true,
      value: undefined,
    });
  });
  await page.getByRole("button", { name: "Use microphone" }).click();
  await expect(page.getByText(/Voice input is unavailable/)).toBeVisible();
  await page.evaluate(() => {
    class Denied {
      onerror?: (ev: { error: string }) => void;
      start() {
        setTimeout(() => this.onerror?.({ error: "not-allowed" }), 2);
      }
      abort() {}
    }
    Object.defineProperty(window, "SpeechRecognition", {
      configurable: true,
      value: Denied,
    });
  });
  await page.getByRole("button", { name: "Use microphone" }).click();
  await expect(page.getByText(/permission was declined/)).toBeVisible();
  await page.evaluate(() => {
    class Dictation {
      onresult?: (e: unknown) => void;
      onend?: () => void;
      start() {
        setTimeout(() => {
          this.onresult?.({ results: [[{ transcript: "Help me" }]] });
          this.onend?.();
        }, 5);
      }
      stop() {
        this.onend?.();
      }
      abort() {}
    }
    Object.defineProperty(window, "SpeechRecognition", {
      configurable: true,
      value: Dictation,
    });
  });
  await page.getByRole("button", { name: "Use microphone" }).click();
  await expect(page.getByLabel("Your question")).toHaveValue("Help me");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByText("Look below the soil line.")).toBeVisible();
  await expect(page.getByTestId("tutor-pointer")).toBeVisible();
  await page.screenshot({ path: shots + "/science-tutor.png" });
  await page.getByRole("button", { name: "Roots", exact: true }).click();
  await expect(page.getByTestId("tutor-overlay")).toHaveCount(0);
  await page.getByRole("button", { name: "Ask EDEN tutor" }).click();
  await page.getByRole("button", { name: "Replay guidance" }).click();
  await expect(page.getByTestId("tutor-pointer")).toBeVisible();
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await page.getByRole("link", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL(/\/subjects\/science\?after=/);
  await page.getByRole("link", {name:"‹ Subjects"}).click();
  await page.locator(".subject-tile").filter({ hasText: "English" }).click();
  await page
    .locator(".path-node")
    .filter({ hasText: "Build a sentence" })
    .click();
  await page.getByRole("button", { name: "Start", exact: true }).click();
  for (const word of ["The market", "opens", "early."]) {
    await page.getByRole("button", { name: word, exact: true }).focus();
    await page.keyboard.press("Enter");
  }
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.locator(".lesson-feedback .good")).toBeVisible();
});
test("a local timed mock autosaves, resumes, reviews by section and returns a private graded result", async ({
  page,
  context,
}) => {
  await signup(page);
  await enroll(page, "NPSE", "english");
  await page.getByText("More", { exact: true }).click();
  await page.getByRole("link", { name: "Exams", exact: true }).click();
  await page.getByRole("button", { name: "Start mock" }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  await expect(page.getByRole("button", { name: /Ask EDEN|Hint/ })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Loud", exact: true }).click();
  await page.getByRole("button", { name: "Next question" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await context.setOffline(true);
  await page.getByRole("button", { name: "12", exact: true }).click();
  await expect(page.getByRole("main").getByRole("alert")).toContainText(
    "Connection interrupted",
  );
  await context.setOffline(false);
  await page.getByRole("button", { name: "Retry save" }).click();
  await expect(page.getByText("Saved", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Save and exit" }).click();
  await page.getByRole("link", { name: "Resume mock" }).click();
  await expect(
    page.getByRole("button", { name: "12", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("button", { name: "Review all questions" }).click();
  await expect(page.getByText("2 of 4 answered.")).toBeVisible();
  await page.setViewportSize({ width: 375, height: 760 });
  await page.screenshot({ path: shots + "/mock-review.png" });
  await page.getByRole("button", { name: "Submit mock" }).click();
  await expect(
    page.getByRole("heading", { name: "Mock result" }),
  ).toBeVisible();
  await expect(page.locator(".mock-score")).toHaveText("2 / 4");
  await page.locator("summary").first().click();
  await expect(
    page.getByText("Loud describes a high level of sound."),
  ).toBeVisible();
  await page.screenshot({ path: shots + "/mock-result.png" });
  await page.getByRole("link", { name: "My results" }).click();
  await expect(
    page.getByRole("link", { name: "NPSE mixed-subject mock" }),
  ).toBeVisible();
});
test("a WASSCE learner draws a segment using pointer and keyboard coordinates", async ({
  page,
}) => {
  await signup(page);
  await enroll(page, "WASSCE", "mathematics");
  await page.getByRole("button", { name: "Start lesson", exact: true }).click();
  const graph = page.getByRole("img", { name: /Coordinate grid/ });
  const first = await graph.evaluate((node) => {
    const ctm = (node as SVGSVGElement).getScreenCTM()!;
    const p = new DOMPoint(28 + 190 / 6, 218 - (2 * 190) / 6).matrixTransform(
      ctm,
    );
    return { x: p.x, y: p.y };
  });
  await page.mouse.click(first.x, first.y);
  await expect(page.getByLabel("Endpoint")).toHaveValue("1");
  await page.getByRole("button", { name: "Hint", exact: true }).click();
  await expect(page.locator(".caption")).toContainText("What is the question asking you to find?");
  await page.getByRole("button", { name: "I don’t get it", exact: true }).click();
  await expect(page.locator("svg.draw-cue")).toBeVisible();
  expect(
    await page
      .locator(".draw-cue polyline")
      .evaluate((p) => (p as SVGPolylineElement).getTotalLength()),
  ).toBeGreaterThan(40);
  await page.getByRole("button", { name: "I don’t get it", exact: true }).click();
  await expect(page.locator(".symbol-cue")).toHaveText("(x, y)");
  const x = page.getByRole("slider", { name: "x coordinate" }),
    y = page.getByRole("slider", { name: "y coordinate" });
  await x.focus();
  for (let n = 0; n < 4; n++) await page.keyboard.press("ArrowRight");
  await y.focus();
  for (let n = 0; n < 5; n++) await page.keyboard.press("ArrowRight");
  await expect(graph.locator("line")).toHaveCount(1);
  await page.screenshot({ path: shots + "/graph-exercise.png" });
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.locator(".lesson-feedback .good")).toBeVisible();
});
test("email-only server supports signup, email verification, reset, revocation and sign-in with the new password", async ({
  browser,
}) => {
  const origin = "http://127.0.0.1:3216";
  const context = await browser.newContext({ baseURL: origin });
  const second = await browser.newContext({ baseURL: origin });
  try {
    const page = await context.newPage();
    await page.goto("/signin");
    await expect(
      page.getByRole("button", { name: "Continue with Google" }),
    ).toHaveCount(0);
    const user = await signup(page);
    await enroll(page, "BECE", "english");
    const recovery = await second.newPage();
    await recovery.goto("/signin");
    await recovery.getByRole("link", { name: "Resend verification" }).click();
    await expect(recovery.getByRole("heading", { name: "Resend email verification." })).toBeVisible();
    await recovery.getByLabel("Email", { exact: true }).fill(user.email);
    await recovery
      .getByRole("button", { name: "Resend verification link" })
      .click();
    await expect(recovery.getByRole("status")).toContainText("new link");
    const { readLocalLink } = await import("../../src/server/mail");
    const link = async (kind: "reset" | "verify") => {
      const message = new URL(await readLocalLink(user.email, kind));
      expect(message.origin).toBe(origin);
      await recovery.goto(message.href);
    };
    await link("verify");
    await recovery.getByRole("button", { name: "Verify email" }).click();
    await expect(recovery.getByRole("status")).toContainText("Email verified");
    await recovery.goto("/forgot");
    await recovery.getByLabel("Email", { exact: true }).fill(user.email);
    await recovery.getByRole("button", { name: "Send reset link" }).click();
    await expect(recovery.getByRole("status")).toContainText("reset link");
    await link("reset");
    const replacement = randomUUID() + randomUUID();
    await recovery.getByLabel("New password",{exact:true}).fill(replacement);
    await recovery.getByLabel("Confirm password",{exact:true}).fill(replacement);
    await recovery.getByRole("button", { name: "Save password" }).click();
    await expect(recovery.locator(".notice")).toContainText(
      "Password updated",
    );
    await page.goto("/home");
    await expect(page).toHaveURL(/signin/);
    await page.getByLabel("Email", { exact: true }).fill(user.email);
    await page.getByLabel("Password", { exact: true }).fill(replacement);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "My learning" }),
    ).toBeVisible();
  } finally {
    await context.close();
    await second.close();
  }
});
test("landing, account and path fit five viewports, keyboard, reduced motion and enlarged type", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.getByRole("heading", { name: /Exam preparation/ }),
  ).toBeVisible();
  await page.evaluate(() => document.fonts.ready);
  await page.screenshot({
    path: shots + "/local-landing.png",
    animations: "disabled",
  });
  await signup(page);
  await enroll(page, "NPSE", "science");
  await page.locator(".subject-tile").filter({ hasText: "Science" }).click();
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const width of [320, 375, 768, 1100, 1280]) {
    await page.setViewportSize({ width, height: 820 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  for (const route of [
    "/home",
    "/account",
    "/subjects",
    "/practice",
    "/mocks",
    "/results",
  ]) {
    await page.goto(route);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await page.setViewportSize({ width: 320, height: 780 });
    const report = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
      .analyze();
    expect(
      report.violations.map((v) => v.id),
      route,
    ).toEqual([]);
    await page.evaluate(
      () => (document.documentElement.style.fontSize = "200%"),
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      route,
    ).toBe(true);
  }
  await page.goto("/subjects/science");
  await page.setViewportSize({ width: 320, height: 700 });
  await expect(page.locator(".path-node.current")).toBeVisible();
  await page.screenshot({
    path: shots + "/science-path-mobile.png",
    animations: "disabled",
  });
  await page.getByText("Menu", { exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Account", exact: true }),
  ).toBeVisible();
  await page.getByText("Menu", { exact: true }).click();
  const scan = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(scan.violations.map((v) => v.id)).toEqual([]);
  await page.evaluate(() => (document.documentElement.style.fontSize = "200%"));
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("generated practice uses signed physics questions, preserves the original during remediation and explains a solve",async({page,baseURL})=>{
  await signup(page);await enroll(page,"BECE","Mathematics");
  await page.goto("/practice/simulations");
  await expect(page.getByRole("heading",{name:"Interactive practice"})).toBeVisible();
  await page.getByLabel("Choose a topic").selectOption("pulley");
  const generated=page.waitForResponse(r=>r.url().endsWith("/api/generate-question")&&r.request().method()==="POST");
  await page.getByRole("button",{name:"Generate question"}).click();
  const q=await (await generated).json();
  expect(q.questionToken).toBeTruthy();
  const heading=page.getByRole("heading",{name:q.promptText});
  await expect(heading).toBeVisible();
  const tampered=await page.request.post("/api/tutor",{headers:{Origin:baseURL!},data:{simulationState:{...q,questionToken:q.questionToken+"x"},mode:"check"}});
  expect(tampered.status()).toBe(422);
  await page.getByRole("button",{name:"Check",exact:true}).click();
  await expect(page.getByText("How does sharing the load among the supporting ropes change the effort required?")).toBeVisible();
  await page.getByRole("button",{name:"Check",exact:true}).click();
  await expect(page.getByRole("heading",{name:"One smaller step"})).toBeVisible();
  await page.getByRole("button",{name:"Two",exact:true}).click();
  await expect(heading).toBeVisible();
  const effort=page.getByRole("slider",{name:"Effort (N)",exact:true});
  await expect(effort).toBeEnabled();
  const chosen=String(Math.round(q.targetState.effortForceN*10)/10);
  await effort.fill(chosen);
  await expect(effort).toHaveValue(chosen);
  await page.getByRole("button",{name:"Check",exact:true}).click();
  await expect(page.getByText("Well done! Your result satisfies the question.")).toBeVisible();
  await page.getByRole("button",{name:"Why?",exact:true}).click();
  await expect(page.getByText(/The ropes share the load/)).toBeVisible();
});
