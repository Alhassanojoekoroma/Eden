import { test as base, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { randomUUID } from "node:crypto";
import { database } from "../../src/server/db";
import { visibleVersions } from "../../src/server/catalogue";
import { courses } from "../../src/server/study-library";
import type { Lesson } from "../../src/lesson/contracts";
const db = database();
const target = new URL(process.env.DATABASE_URL!);
if (target.hostname !== "127.0.0.1" || target.pathname !== "/eden_test")
  throw Error("Isolated EDEN QA required.");
const test = base.extend<{ learner: { email: string; password: string } }>({
  learner: async ({ context, baseURL }, runWithLearner) => {
    const email = randomUUID() + "@eden.test",
      password = randomUUID() + randomUUID();
    try {
      for (const operation of ["register", "login"])
        expect(
          (
            await context.request.post("/api/v1/access", {
              headers: { Origin: baseURL! },
              data: { operation, email, password },
            })
          ).ok(),
        ).toBe(true);
      await runWithLearner({ email, password });
    } finally {
      await db.user.deleteMany({ where: { email } });
    }
  },
});
test.afterAll(() => db.$disconnect());

async function allSubjects(
  page: Page,
  track: string,
  startingSubject?: string,
) {
  await page.goto("/onboarding");
  await page.getByRole("button", { name: new RegExp("^" + track) }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  const list = page.getByRole("group", { name: "Subjects", exact: true });
  const count = await list.getByRole("checkbox").count();
  expect(count).toBeGreaterThan(2);
  await list.getByRole("button", { name: "Select all", exact: true }).click();
  await expect(list.getByRole("status")).toHaveText(count + " selected");
  await page.reload();
  await expect(list.locator("input:checked")).toHaveCount(count);
  await list.getByRole("button", { name: "Deselect all" }).click();
  await expect(
    page.getByRole("button", { name: "Save and continue" }),
  ).toBeDisabled();
  await list.getByRole("button", { name: "Select all", exact: true }).click();
  if (startingSubject)
    await page.getByLabel("Starting subject").selectOption(startingSubject);
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page.locator(".subject-tile")).toHaveCount(count);
  return count;
}
async function arrange(page: Page, l: Lesson, key: string) {
  if (l.widgetType === "thermometer") {
    const slider = page.getByRole("slider", {
      name: "Temperature in degrees Celsius",
    });
    await slider.focus();
    await slider.press("Home");
    for (let i = 0; i < Number(key); i++) await slider.press("ArrowRight");
    await expect(
      page.getByRole("img", {
        name: new RegExp("Thermometer at " + key + " degrees"),
      }),
    ).toBeVisible();
  } else if (l.widgetType === "circuit_lab") {
    if (
      key.startsWith("1") &&
      (await page.getByRole("button", { name: "Close switch" }).count())
    )
      await page.getByRole("button", { name: "Close switch" }).click();
    await page
      .getByLabel("Resistance", { exact: true })
      .selectOption(key.split(",")[1]);
    await expect(page.locator(".lab-canvas output")).toContainText(
      String(l.volts / Number(key.split(",")[1])) + " A",
    );
  } else if (l.widgetType === "atom_balance") {
    const selects = page.locator(".lab-canvas").getByRole("combobox");
    for (const [i, n] of key.split(",").entries())
      await selects.nth(i).selectOption(n);
    for (const row of await page.locator(".lab-canvas tbody tr").all())
      expect(await row.locator("td").allTextContents()).toEqual([
        await row.locator("td").first().innerText(),
        await row.locator("td").first().innerText(),
      ]);
  }
}
for (const [track, code] of [
  ["NPSE", "npse-thermometer"],
  ["BECE", "bece-circuit-bench"],
  ["WASSCE", "wassce-atom-ledger"],
]) {
  test(
    track +
      " keeps every subject, resumes the same science step and awards one completion",
    async ({ page, context, browser, baseURL, learner }) => {
      test.setTimeout(120000);
      const errors: string[] = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const n = await allSubjects(page, track);
      const c = courses.find((c) => c.lesson.id === "course-" + code)!,
        steps = c.rubric.course!.steps;
      const road = "/subjects/" + c.subject.toLowerCase().replaceAll(" ", "-");
      await page.goto(road + "?lesson=" + c.lesson.id);
      if (track === "BECE") {
        const blocked = await context.request.post("/api/v1/attempts", {
          headers: { Origin: baseURL! },
          data: {
            lessonVersionId: "course-bece-circuit-current-v1",
            mode: "LEARN",
            key: randomUUID(),
          },
        });
        expect(blocked.status()).toBe(403);
        expect((await blocked.json()).code).toBe("LESSON_LOCKED");
      }
      await page.getByRole("button", { name: "Start", exact: true }).click();
      await expect(
        page.getByRole("heading", {
          name: steps[0].lesson.prompt,
          exact: true,
        }),
      ).toBeVisible();
      const attempt = new URL(page.url()).pathname;
      await arrange(page, steps[0].lesson, steps[0].rubric.expected[0]);
      await page.getByRole("button", { name: "Check", exact: true }).click();
      await page.getByRole("button", { name: "Continue", exact: true }).click();
      await expect(
        page.getByRole("heading", { name: steps[1].lesson.prompt }),
      ).toBeVisible();
      await page.getByRole("button", { name: "Exit lesson" }).click();
      await expect(page).toHaveURL(baseURL + attempt + "/overview");
      await expect(page.getByText("1 of 3 exercises complete")).toBeVisible();
      await page.getByRole("link", { name: "Resume exercise" }).click();
      await expect(page).toHaveURL(baseURL + attempt);
      await page.reload();
      await expect(
        page.getByRole("heading", { name: steps[1].lesson.prompt }),
      ).toBeVisible();
      await page.goto("/account");
      await page.getByRole("button", { name: "Sign out" }).click();
      await expect(page).toHaveURL(baseURL + "/");
      const fresh = await browser.newContext({
        baseURL,
        viewport: { width: 390, height: 780 },
      });
      try {
        const returning = await fresh.newPage();
        await returning.goto("/signin");
        await returning
          .getByLabel("Email", { exact: true })
          .fill(learner.email);
        await returning
          .getByLabel("Password", { exact: true })
          .fill(learner.password);
        await returning
          .getByRole("button", { name: "Sign in", exact: true })
          .click();
        await expect(returning.locator(".subject-tile")).toHaveCount(n);
        await returning.getByRole("link", { name: "Resume lesson" }).click();
        await expect(returning).toHaveURL(baseURL + attempt);
        for (let i = 1; i < steps.length; i++) {
          await expect(
            returning.getByRole("heading", { name: steps[i].lesson.prompt }),
          ).toBeVisible();
          await arrange(
            returning,
            steps[i].lesson,
            steps[i].rubric.expected[0],
          );
          if (track === "BECE" && i === steps.length - 1) {
            await returning.route(
              "**/api/v1/attempts/*/events",
              async (route) => {
                if (route.request().postDataJSON()?.action?.kind === "check")
                  await new Promise((resolve) => setTimeout(resolve, 2400));
                await route.continue();
              },
            );
          }
          await returning
            .getByRole("button", { name: "Check", exact: true })
            .click();
          if (i + 1 < steps.length)
            await returning
              .getByRole("button", { name: "Continue", exact: true })
              .click();
        }
        await expect(
          returning.getByRole("heading", { name: "Lesson complete" }),
        ).toBeVisible();
        await returning
          .getByRole("link", { name: "Continue", exact: true })
          .click();
        await expect.poll(() => new URL(returning.url()).pathname).toBe(road);
        if (track === "BECE")
          await expect(
            returning.locator(".path-node[aria-pressed=true]"),
          ).toContainText("Set a target current");
        await returning.goto("/subjects/manage");
        await returning
          .getByRole("checkbox", { name: c.subject, exact: true })
          .uncheck();
        await returning.getByRole("button", { name: "Save subjects" }).click();
        await expect(returning.locator(".subject-tile")).toHaveCount(n - 1);
        await returning.getByRole("link", { name: "Manage subjects" }).click();
        await returning
          .getByRole("checkbox", { name: c.subject, exact: true })
          .check();
        await returning.getByRole("button", { name: "Save subjects" }).click();
        await expect(
          returning.locator(".subject-tile").filter({ hasText: c.subject }),
        ).toContainText("1 completed");
        await expect(returning.getByText(/10 XP · 1 completed/)).toBeVisible();
        await expect(returning.getByText(/1-day study streak/)).toBeVisible();
        expect(errors).toEqual([]);
      } finally {
        await fresh.close();
      }
    },
  );
}
test("new passwords give local strength and confirmation feedback, change revokes sessions", async ({
  page,
  context,
  baseURL,
  learner,
}) => {
  await page.setViewportSize({ width: 320, height: 740 });
  await page.goto("/onboarding");
  await allSubjects(page, "BECE");
  await page.goto("/account");
  await page.getByText("Change password", { exact: true }).click();
  const old = page.getByLabel("Current password", { exact: true }),
    next = page.getByLabel("New password", { exact: true }),
    confirm = page.getByLabel("Confirm password", { exact: true });
  await old.fill(learner.password);
  await next.fill("Password123!");
  await expect(page.getByText("Weak password", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Show new password", exact: true })
    .click();
  await expect(next).toHaveAttribute("type", "text");
  await expect(next).toHaveValue("Password123!");
  await page
    .getByRole("button", { name: "Hide new password", exact: true })
    .click();
  const denied = await context.request.put("/api/v1/me/password", {
    headers: { Origin: baseURL! },
    data: { current: learner.password, password: "Password123!" },
  });
  expect(denied.status()).toBe(422);
  expect((await denied.json()).code).toBe("WEAK_PASSWORD");
  const replacement = randomUUID() + randomUUID();
  await next.fill(replacement);
  await confirm.fill("something else");
  await expect(page.getByText("Passwords do not match yet.")).toBeVisible();
  await confirm.fill(replacement);
  await expect(
    page.getByText("Strong password", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Save new password" }).click();
  await expect(page).toHaveURL(/\/signin/);
  await page.getByLabel("Email", { exact: true }).fill(learner.email);
  await page.getByLabel("Password", { exact: true }).fill(replacement);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(baseURL + "/account");
});
test("public experiments, FAQ, exam links, artwork and responsive layout", async ({
  page,
  context,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("response", (r) => {
    if (r.status() >= 400)
      errors.push(r.status() + " " + new URL(r.url()).pathname);
  });
  await page.goto("/");
  const bench = page.getByRole("region", { name: "Experiment bench" });
  await bench.getByRole("button", { name: "Close switch" }).click();
  await expect(bench.locator(".lab-canvas output")).toHaveText("Current: 4 A");
  await bench.getByRole("button", { name: "Check answer" }).click();
  await expect(
    bench.getByText("Your switch and resistance produce the required current."),
  ).toBeVisible();
  await bench.getByRole("button", { name: "Chemistry" }).click();
  await bench
    .getByLabel("Coefficient of H₂", { exact: true })
    .selectOption("2");
  await bench
    .getByLabel("Coefficient of H₂O", { exact: true })
    .selectOption("2");
  await bench.getByRole("button", { name: "Check answer" }).click();
  await expect(
    bench.getByText(
      "Your coefficients conserve each element in the smallest whole-number ratio.",
    ),
  ).toBeVisible();
  await page
    .getByText("Are these official past papers?", { exact: true })
    .click();
  await expect(
    page.getByText(/EDEN currently offers original examination-style/),
  ).toBeVisible();
  for (const width of [320, 390, 768, 1280]) {
    await page.setViewportSize({ width, height: 800 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  }
  const report = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa"])
    .analyze();
  expect(report.violations.map((v) => v.id)).toEqual([]);
  const manifest = await (
    await context.request.get("/manifest.webmanifest")
  ).json();
  for (const icon of manifest.icons)
    expect((await context.request.get(icon.src)).ok()).toBe(true);
  for (const target of await page
    .locator('a[href^="#"]')
    .evaluateAll((a) =>
      a.map((el) => el.getAttribute("href")!).filter((h) => h.length > 1),
    ))
    await expect(page.locator(target)).toHaveCount(1);
  expect(errors).toEqual([]);
});

type VoiceProbe = {
  lines: string[];
  pauses: number;
  starts: number;
  aborts: number;
  pulses: number;
  finish: () => void;
  emit: (text: string) => void;
};
declare global {
  interface Window {
    edenVoice: VoiceProbe;
  }
}

test("question playback, automatic visual hints, hands-free follow-ups and one celebration", async ({
  page,
  context,
  baseURL,
  learner,
}) => {
  await allSubjects(page, "BECE");
  const speechRequests: string[] = [];
  page.on("request", (request) => {
    if (new URL(request.url()).pathname.endsWith("/speech"))
      speechRequests.push(request.url());
  });
  expect(learner.email).toBeTruthy();
  const saved = await context.request.put("/api/v1/me/settings", {
    headers: { Origin: baseURL! },
    data: {
      audioEnabled: true,
      voiceName: "",
      voiceSpeed: 1,
      reducedMotion: false,
      hapticsEnabled: true,
      celebrationSound: false,
    },
  });
  expect(saved.ok()).toBe(true);
  await page.addInitScript(() => {
    let line: SpeechSynthesisUtterance | undefined;
    const mic: { current?: Recognition } = {};
    class Recognition {
      onresult?: (event: unknown) => void;
      onend?: () => void;
      start() {
        mic.current = this;
        window.edenVoice.starts++;
      }
      abort() {
        if (mic.current === this) mic.current = undefined;
        window.edenVoice.aborts++;
      }
      stop() {
        this.onend?.();
        this.abort();
      }
    }
    window.edenVoice = {
      lines: [],
      pauses: 0,
      starts: 0,
      aborts: 0,
      pulses: 0,
      finish: () => {
        const current = line;
        line = undefined;
        current?.onend?.(new Event("end") as SpeechSynthesisEvent);
      },
      emit: (text) => {
        const active = mic.current;
        if (!active) throw Error("Recognition is idle");
        active.onresult?.({ results: [[{ transcript: text }]] });
        active.onend?.();
        mic.current = undefined;
      },
    };
    const synth = Object.assign(new EventTarget(), {
      getVoices: () => [],
      resume: () => {},
      pause: () => {
        window.edenVoice.pauses++;
      },
      cancel: () => {
        line = undefined;
      },
      speak: (utterance: SpeechSynthesisUtterance) => {
        line = utterance;
        window.edenVoice.lines.push(utterance.text);
      },
    });
    Object.defineProperty(window, "speechSynthesis", {
      configurable: true,
      value: synth,
    });
    Object.defineProperty(window, "SpeechRecognition", {
      configurable: true,
      value: Recognition,
    });
    Object.defineProperty(navigator, "vibrate", {
      configurable: true,
      value: () => {
        window.edenVoice.pulses++;
        return true;
      },
    });
  });
  await page.goto("/subjects/mathematics?lesson=lesson-bece-angles-001");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await page.getByRole("button", { name: "Pause question" }).click();
  await page.getByRole("button", { name: "Resume question" }).click();
  await page.getByRole("button", { name: "Stop reading" }).click();
  await page.getByRole("button", { name: "Question guide" }).click();
  expect(
    await page.evaluate(
      () =>
        window.edenVoice.lines.filter((l) => l.includes("sectors around"))
          .length,
    ),
  ).toBe(1);
  await page.getByRole("button", { name: "Replay question" }).click();
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          window.edenVoice.lines.filter((l) => l.includes("sectors around"))
            .length,
      ),
    )
    .toBe(2);
  const answer = page.getByRole("textbox", { name: "Missing angle" });
  await answer.fill("40");
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.getByTestId("tutor-pointer")).toBeVisible();
  await expect
    .poll(() => page.evaluate(() => window.edenVoice.lines))
    .toContain("Which marked sectors can you add before finding the missing angle?");
  expect(speechRequests).toEqual([]);
  const attemptId = new URL(page.url()).pathname.split("/").pop()!;
  const event = await db.attempt.findUniqueOrThrow({
    where: { id: attemptId },
  });
  const speech = await context.request.post(
    "/api/v1/attempts/" + attemptId + "/speech",
    { headers: { Origin: baseURL! }, data: { revision: event.revision } },
  );
  expect(speech.status()).toBe(403);
  expect((await speech.json()).code).toBe("VOICE_UNAVAILABLE");
  await page.getByRole("button", { name: "Ask EDEN tutor" }).click();
  await page.getByRole("checkbox", { name: "Hands-free conversation" }).check();
  expect(await page.evaluate(() => window.edenVoice.starts)).toBe(0);
  await page.getByRole("button", { name: "Use microphone" }).click();
  for (const [index, phrase] of [
    "Explain the angle",
    "Can you give another clue?",
  ].entries()) {
    await expect
      .poll(() => page.evaluate(() => window.edenVoice.starts))
      .toBe(index + 1);
    const reply = page.waitForResponse(
      (r) =>
        r.url().endsWith("/events") &&
        r.request().postDataJSON()?.action?.kind === "ask",
    );
    await page.evaluate((text) => window.edenVoice.emit(text), phrase);
    expect((await reply).ok()).toBe(true);
    await page.getByRole("button", { name: "Stop speaking" }).click();
  }
  await expect.poll(() => page.evaluate(() => window.edenVoice.starts)).toBe(3);
  await page.getByRole("button", { name: "End voice session" }).click();
  await page.getByRole("button", { name: "Close tutor" }).click();
  await answer.fill("50");
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Lesson complete" }),
  ).toBeVisible();
  await expect(page.locator(".spark-burst")).toHaveCount(1);
  expect(await page.evaluate(() => window.edenVoice.pulses)).toBe(1);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Lesson complete" }),
  ).toBeVisible();
  expect(await page.evaluate(() => window.edenVoice.pulses)).toBe(0);
  await expect(page.locator(".spark-burst")).toHaveCount(0);
});

test("a mobile learner keeps a primary starting subject and can take or skip a subject check", async ({
  page,
  learner,
}) => {
  expect(learner.email).toMatch(/@eden\.test$/);
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto("/onboarding");
  await page.getByRole("button", { name: /^BECE/ }).click();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByRole("checkbox", { name: "Mathematics", exact: true })
    .check();
  await page.getByRole("checkbox", { name: "English", exact: true }).check();
  await page.getByLabel("Starting subject").selectOption("english");
  await page.reload();
  await expect(page.getByLabel("Starting subject")).toHaveValue("english");
  await page.getByRole("checkbox", { name: /I agree/ }).check();
  await page.getByRole("button", { name: "Save and continue" }).click();
  await expect(page.locator(".subject-tile")).toHaveCount(2);
  await page.locator(".subject-tile").filter({ hasText: "English" }).click();
  await expect(
    page.getByRole("button", { name: "Start", exact: true }),
  ).toBeVisible();
  await page.getByText("Optional starting check", { exact: true }).click();
  await page.getByRole("button", { name: "Try the starting question" }).click();
  await page
    .getByRole("button", { name: "The boys is ready.", exact: true })
    .click();
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(
    page.getByText(/I’m unsure which step went wrong/),
  ).toBeVisible();
  await page.getByRole("button", { name: /^(Hint|I don’t get it)$/ }).click();
  await expect(page.locator(".reason")).toHaveCount(0);
  const checkPath = new URL(page.url()).pathname;
  await page.getByRole("button", { name: "Exit lesson" }).click();
  await expect(page).toHaveURL(new RegExp(checkPath + "/overview$"));
  await page.goto("/home");
  await page.getByRole("link", { name: "Resume lesson" }).click();
  await expect.poll(() => new URL(page.url()).pathname).toBe(checkPath);
  await page
    .getByRole("button", { name: "The boys are ready.", exact: true })
    .click();
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Starting check complete" }),
  ).toBeVisible();
  await expect(page.locator(".lesson-feedback .good")).toContainText(
    "Your choice fits the clues",
  );
  await expect(page.locator(".reason")).toContainText(/plural|agree/i);
  await page.getByRole("link", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL(
    /\/subjects\/english\?lesson=course-bece-agreement/,
  );
  await expect(page.locator(".path-node[aria-pressed=true]")).toContainText(
    "Match subjects and verbs",
  );
  await page.goto("/home");
  await expect(page.getByText(/0 XP · 0 completed/)).toBeVisible();
  await page.getByRole("link", { name: "Continue on your roadmap" }).click();
  await expect(page.locator(".path-node[aria-pressed=true]")).toContainText(
    "Match subjects and verbs",
  );
  await page.getByRole("button", { name: "Start", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Select the correct sentence." }),
  ).toBeVisible();
  await page.goto("/home");
  await expect(page.getByText(/0 XP · 0 completed/)).toBeVisible();
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});
test("wrong answers, Why, different worked examples and correct explanations use the saved question", async ({
  page,
  baseURL,
  learner,
}) => {
  expect(learner.email).toBeTruthy();
  await allSubjects(page, "BECE", "english");
  await page.setViewportSize({ width: 360, height: 760 });
  await page.goto("/subjects/mathematics?lesson=lesson-bece-angles-001");
  await page.getByRole("button", { name: "Start", exact: true }).click();
  const answer = page.getByRole("textbox", { name: "Missing angle" });
  await answer.fill("40");
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(
    page.getByText(/With your angle, the sectors total 350°/),
  ).toBeVisible();
  await page.getByRole("button", { name: "I don’t get it", exact: true }).click();
  await expect(page.locator(".caption")).toContainText("What is the sum of the marked angles?");
  await expect(page.locator(".caption")).not.toContainText(/\b50\b/);
  await answer.fill("42");
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await page.getByRole("button", { name: "Show method" }).click();
  await expect(page.locator(".reason")).toContainText(
    "A different angle problem",
  );
  await expect(page.locator(".reason")).not.toContainText("50°");
  const attempt = new URL(page.url()).pathname;
  await page.getByRole("button", { name: "Exit lesson" }).click();
  await expect(page).toHaveURL(baseURL + attempt + "/overview");
  await page.goBack();
  await expect(page).toHaveURL(baseURL + attempt);
  await expect(answer).toHaveValue("42");
  await answer.fill("50");
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.locator(".good")).toContainText(
    "Your angle completes the full turn.",
  );
  await expect(page.locator(".reason")).toContainText("360° − 310° = 50°");
  await page.getByRole("link", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL(/\/subjects\/mathematics\?after=/);
  await page.getByText("Menu", { exact: true }).click();
  await page.getByRole("link", { name: "Home", exact: true }).click();
  await expect(
    page.getByRole("link", { name: "Continue on your roadmap" }),
  ).toHaveAttribute("href", /\/subjects\/mathematics\?after=/);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("NPSE Science offers a starting check from an existing standalone activity", async ({
  page,
  learner,
}) => {
  expect(learner.email).toBeTruthy();
  await page.setViewportSize({ width: 360, height: 760 });
  await allSubjects(page, "NPSE", "english");
  await page
    .locator(".subject-tile")
    .filter({ has: page.getByText("Science", { exact: true }) })
    .click();
  await page.getByText("Optional starting check", { exact: true }).click();
  await page.getByRole("button", { name: "Try the starting question" }).click();
  await expect(
    page.getByRole("heading", { name: "Label the part below the soil." }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Roots", exact: true }).click();
  await page.getByRole("button", { name: "Check", exact: true }).click();
  await expect(page.locator(".reason")).toContainText("Roots take in water");
  await page.getByRole("link", { name: "Continue", exact: true }).click();
  await expect(page).toHaveURL(
    /\/subjects\/science\?lesson=lesson-npse-plant-v1&track=NPSE$/,
  );
  await expect(page.locator(".path-node[aria-pressed=true]")).toContainText(
    "Parts of a plant",
  );
});

test("Study assistance checks sign-in, learning consent, Buddy preferences and exam mode", async ({ page, context, playwright, baseURL, learner }) => {
  const path = "/api/tutor/conversation";
  const request = { headers: { origin: baseURL! }, data: { question: "Why do we add vector components?" } };
  const guest = await playwright.request.newContext({ baseURL });
  try { expect((await guest.post(path, request)).status()).toBe(401); } finally { await guest.dispose(); }
  expect((await context.request.post(path, request)).status()).toBe(403);
  await allSubjects(page, "BECE");
  const user = await db.user.findUniqueOrThrow({ where: { email: learner.email } });
  await db.learnerProfile.update({ where: { userId: user.id }, data: { buddyMode: "OFF" } });
  expect((await context.request.post(path, request)).status()).toBe(403);
  await db.learnerProfile.update({ where: { userId: user.id }, data: { buddyMode: "GUIDED" } });
  const version = await db.lessonVersion.findFirstOrThrow({ where: { ...visibleVersions(), lesson: { topic: { trackCode: "BECE" } },
    definition: { path: ["widgetType"], equals: "angle_sum" } } });
  const attempt = await db.attempt.create({ data: { userId: user.id, lessonVersionId: version.id, mode: "LEARN" } });
  await page.addInitScript(() => localStorage.setItem("eden.voiceGuide.v1", JSON.stringify({ enabled: false })));
  await page.goto("/lesson/" + attempt.id);
  await page.getByTestId("tutor-ask-input").click();
  await page.getByTestId("tutor-ask-input").fill("What is the speed of a bus travelling 156 km in 2 hours?");
  await page.getByTestId("tutor-ask-input").press("Enter");
  await expect(page.getByTestId("tutor-bubble")).toContainText("78 km/h");
  const stale = await context.request.post(path, { ...request, data: { ...request.data, attemptId: attempt.id, stepIndex: 1 } });
  expect(stale.status()).toBe(409);
  await db.attempt.create({ data: { userId: user.id, lessonVersionId: version.id, mode: "EXAM" } });
  expect((await context.request.post(path, request)).status()).toBe(403);
});

test("Practice boards wait for the learner, save their answers and grow a results flower", async ({ page, context, learner }, info) => {
  test.setTimeout(125_000);
  await context.addInitScript(() => localStorage.setItem("eden.voiceGuide.v1", JSON.stringify({ enabled: false })));
  await context.route("**/api/tts", route => route.abort());
  await page.emulateMedia({ reducedMotion: "reduce" });
  await allSubjects(page, "WASSCE");
  await page.goto("/practice");
  const lesson = page.getByRole("link", { name: /Vector addition/ });
  for (const width of [390, 1366]) {
    await page.setViewportSize({ width, height: 800 });
    await expect(lesson).toBeVisible();
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: info.outputPath("practice-" + width + ".png") });
  }
  await lesson.click();
  const board = page.getByTestId("class-board");
  await board.getByRole("button", { name: "Wait for me" }).click();
  const next = board.getByRole("button", { name: "Next step" });
  await next.click({ timeout: 22_000 });
  await expect(board.getByTestId("board-write").filter({ hasText: "(2, 3)" })).toBeVisible();
  await next.click({ timeout: 22_000 });
  await board.getByRole("button", { name: /ready to practise/ }).click();
  await board.getByTestId("board-input").fill("8");
  await board.getByTestId("board-check").click();
  await expect(board.getByTestId("board-write").filter({ hasText: "vertical component?" })).toBeVisible();
  const where = { user: { email: learner.email }, lessonVersionId: "class-v5-ss1-vector-addition" };
  await expect.poll(() => db.attemptEvent.count({ where: { attempt: where, targetId: "check-1" } })).toBe(1);
  const results = await context.newPage();
  await results.goto("/results");
  await expect(results.getByRole("group", { name: "Further Mathematics · Class · 50% complete" })).toBeVisible();
  await board.getByTestId("board-input").fill("4");
  await board.getByTestId("board-check").click();
  await expect(board.getByTestId("board-finished")).toBeVisible();
  await expect.poll(() => db.attempt.count({ where: { ...where, completedAt: { not: null } } })).toBe(1);
  await results.reload();
  await expect(results.getByRole("group", { name: "Further Mathematics · Class · 100% complete" })).toBeVisible();
  const leaders = results.getByRole("complementary", { name: "Top three learners" });
  for (const period of [3, 30, 7]) {
    const tab = leaders.getByRole("link", { name: period + " days" });
    await tab.click();
    await expect(tab).toHaveAttribute("aria-current", "page");
    await expect(leaders).toContainText("last " + period + " days");
  }
  for (const width of [1366, 390]) {
    await results.setViewportSize({ width, height: 800 });
    expect(await results.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await results.evaluate(() => window.scrollTo(0, 0));
    await results.screenshot({ path: info.outputPath("garden-" + width + ".png") });
  }
  await results.getByTestId("tutor-ask-input").click();
  const input = results.getByTestId("tutor-ask-input");
  await input.fill("My bus went 120 km in 2 hours. What is its speed?");
  await input.press("Enter");
  await expect(results.getByTestId("tutor-bubble")).toContainText("60 km/h");
  await input.fill("Can you show me another example?");
  await input.press("Enter");
  await expect(results.getByTestId("tutor-bubble")).toContainText(/metres|distance/i);
  await expect(results.getByTestId("tutor-bubble")).not.toContainText("60 km/h");
  await board.getByTestId("board-again").click();
  await board.getByRole("button", { name: "Wait for me" }).click();
  await board.getByRole("button", { name: /ready to practise/ }).click({ timeout: 30_000 });
  await expect(board.getByTestId("board-input")).toBeVisible();
  await board.getByRole("button", { name: "Hint", exact: true }).click();
  await board.getByRole("button", { name: "Work it out with me" }).click();
  await expect(board.getByTestId("board-write").filter({ hasText: "vertical component?" })).toBeVisible({ timeout: 25_000 });
  await board.getByTestId("board-input").fill("4");
  await board.getByTestId("board-check").click();
  await expect.poll(() => db.attempt.count({ where: { ...where, worked: true, score: 0, completedAt: { not: null } } })).toBe(1);
});
