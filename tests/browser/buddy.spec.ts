import { test, expect, type Page, type BrowserContext } from "@playwright/test";
import { randomUUID } from "node:crypto";
import { database } from "../../src/server/db";

declare global {
  interface Window {
    buddyProbe: { spoken: string[]; mic: number; aborts: number; syntheticClicks: number; lastMouse: number[]; speechError?: (code: string) => void };
  }
}

async function observe(context: BrowserContext) {
  await context.addInitScript(() => {
    const probe: Window["buddyProbe"] = window.buddyProbe = { spoken: [], mic: 0, aborts: 0, syntheticClicks: 0, lastMouse: [] };
    Object.defineProperty(window, "speechSynthesis", { configurable: true, value: {
      getVoices: () => [], resume() {}, cancel() {}, pause() {},
      speak(line: SpeechSynthesisUtterance) { probe.spoken.push(line.text); },
    } });
    Object.defineProperty(window, "SpeechRecognition", { configurable: true, value: class {
      onerror?: (e: {error: string}) => void;
      start() { probe.mic++; probe.speechError = code => this.onerror?.({error: code}); } abort() { probe.aborts++; } stop() { this.abort(); }
    } });
    addEventListener("click", (e) => { if (!e.isTrusted) probe.syntheticClicks++; }, true);
    addEventListener("mousemove", (e) => { if (e.isTrusted) probe.lastMouse = [e.clientX, e.clientY]; }, true);
  });
}
const mode = (page: Page) => page.getByRole("combobox", {name: "Buddy mode"});
async function wrong(page: Page, value: string) {
  await page.getByLabel("Missing angle").fill(value);
  await page.getByRole("button", {name:"Check",exact:true}).click();
  await expect(page.locator(".lesson-feedback")).toContainText("sectors total");
}
async function login(context: BrowserContext, origin: string, email: string, password: string, register = false) {
  for (const operation of register ? ["register","login"] : ["login"]) {
    const res = await context.request.post(origin + "/api/v1/access", { headers:{Origin:origin}, data:{operation,email,password} });
    expect(res.ok()).toBe(true);
  }
}

test("desktop Buddy moves between registered targets independently of the mouse, then waits", async ({ page, context }) => {
  await observe(context);
  await page.goto("/sample");
  await expect(mode(page)).toHaveValue("GUIDED");
  await expect(page.locator('.buddy-controls [data-buddy-art="rive"]')).toBeVisible();
  await wrong(page,"40");
  await page.mouse.move(7, 9);
  const pointer = page.getByTestId("tutor-pointer");
  await expect(pointer).toHaveAttribute("data-target","angle-a");
  const first = await pointer.boundingBox();
  await expect(pointer).toHaveAttribute("data-target","full-turn-arc");
  await expect(pointer.locator('[data-buddy-art="rive"][data-mood="pointing"]')).toBeVisible();
  const marker = await pointer.boundingBox();
  expect(marker?.width).toBeGreaterThanOrEqual(80);
  expect(marker?.width).toBeLessThanOrEqual(96);
  await expect.poll(async () => {
    const p = await pointer.boundingBox();
    return p && first ? Math.hypot(p.x-first.x, p.y-first.y) : 0;
  }).toBeGreaterThan(4);
  expect(await page.evaluate(() => window.buddyProbe.lastMouse)).toEqual([7,9]);
  await expect(pointer).toHaveCount(0);
  await expect(page.locator("[data-ring]")).toHaveCount(0);
  expect(await page.evaluate(() => [window.buddyProbe.mic,window.buddyProbe.syntheticClicks])).toEqual([0,0]);
});

test("Quiet waits for consent, persists dismissal and honours a third-attempt invitation", async ({ page, context, browser, baseURL }) => {
  await observe(context);
  await page.goto("/sample");
  await mode(page).selectOption("QUIET");
  await page.getByRole("button",{name:"Enable tutor voice"}).click();
  await wrong(page,"40");
  await expect(page.locator(".buddy-offer,.scene-overlay,.caption")).toHaveCount(0);
  await wrong(page,"41");
  await expect(page.getByText("Would you like a hint?",{exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Dismiss",exact:true}).click();
  await expect(page.locator(".buddy-offer")).toHaveCount(0);
  await page.reload();
  await expect(mode(page)).toHaveValue("QUIET");
  await wrong(page,"42");
  await expect(page.locator(".buddy-offer,.caption,.scene-overlay")).toHaveCount(0);
  expect(await page.evaluate(() => window.buddyProbe.spoken)).toEqual([]);
  const fresh = await browser.newContext({baseURL});
  try {
    const p = await fresh.newPage();
    await p.goto("/sample");
    await mode(p).selectOption("QUIET");
    for (const v of ["40","41","42"]) await wrong(p,v);
    await expect(p.getByRole("button",{name:"Guide me"})).toBeVisible();
    await expect(p.locator(".lesson-feedback")).not.toContainText(/\b50°?\b/);
    await expect(p.locator(".scene-overlay,.caption")).toHaveCount(0);
    await p.getByRole("button",{name:"Guide me"}).click();
    await expect(p.locator(".caption")).toContainText("sum");
    await expect(p.locator(".caption")).not.toContainText(/\b50°?\b/);
  } finally { await fresh.close(); }
});

test("a late sample response cannot revive Off and the student can reactivate Buddy", async ({page,context}) => {
  await observe(context);
  await page.goto("/sample");
  await expect(mode(page)).toHaveValue("GUIDED");
  let release!: () => void;
  const gate = new Promise<void>((r) => {release=r;});
  await page.route("**/api/v1/sample", async (route) => {
    const reply = await route.fetch();
    if (route.request().postDataJSON().event.action.kind === "check") await gate;
    await route.fulfill({response:reply});
  });
  await wrong(page,"40");
  await mode(page).selectOption("OFF");
  release();
  await expect(page.getByRole("button",{name:"Check",exact:true})).toBeEnabled();
  await wrong(page,"41");
  await wrong(page,"42");
  await expect(page.locator(".buddy-face,.buddy-offer,.scene-overlay,.caption,.question-guide")).toHaveCount(0);
  expect(await page.evaluate(() => window.buddyProbe.spoken)).toEqual([]);
  await page.getByRole("button",{name:"Exit lesson"}).click();
  await expect(mode(page).first()).toHaveValue("OFF");
  await page.goto("/sample");
  await expect(mode(page)).toHaveValue("OFF");
  await mode(page).selectOption("GUIDED");
  await wrong(page,"43");
  await expect(page.getByTestId("tutor-pointer")).toBeVisible();
});

test("mobile rings follow scroll, preserve touch targets and respect reduced motion", async ({browser,baseURL}, info) => {
  const context = await browser.newContext({baseURL,viewport:{width:360,height:510},hasTouch:true,isMobile:true,reducedMotion:"reduce"});
  try {
    await observe(context);
    const page = await context.newPage();
    await page.goto("/sample");
    await page.getByRole("button",{name:"Enable tutor voice"}).click();
    await wrong(page,"40");
    const ring = page.locator('[data-ring="full-turn-arc"]');
    await expect(ring).toBeVisible();
    const room = page.locator("main.room");
    const scroll = await room.evaluate(el => ({
      start: el.scrollTop,
      down: el.scrollHeight - el.clientHeight - el.scrollTop > 65,
    }));
    const touch = await context.newCDPSession(page);
    const swipe = scroll.down ? -1 : 1;
    await touch.send("Input.dispatchTouchEvent", { type: "touchStart", touchPoints: [{ x: 16, y: 260 }] });
    await expect(page.getByTestId("tutor-pointer")).toHaveCount(0);
    for (const delta of [16, 32, 48]) {
      await touch.send("Input.dispatchTouchEvent", { type: "touchMove", touchPoints: [{ x: 16, y: 260 + swipe * delta }] });
    }
    await expect(page.getByTestId("tutor-pointer")).toHaveCount(0);
    await touch.send("Input.dispatchTouchEvent", { type: "touchEnd", touchPoints: [] });
    await expect.poll(async () => Math.abs(await room.evaluate(el => el.scrollTop) - scroll.start)).toBeGreaterThan(2);
    await expect.poll(async () => page.evaluate(() => {
      const ring = document.querySelector('[data-ring="full-turn-arc"]')?.getBoundingClientRect();
      const target = document.querySelector('[data-scene="full-turn-arc"]')?.getBoundingClientRect();
      return ring && target ? Math.abs(ring.top-target.top) : 999;
    })).toBeLessThan(1.5);
    const marker = page.getByTestId("tutor-pointer");
    await expect(marker).toBeVisible();
    const bounds = await marker.boundingBox();
    expect(bounds?.width).toBeGreaterThanOrEqual(48);
    expect(bounds?.width).toBeLessThanOrEqual(64);
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.y).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(360);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(510);
    expect(await marker.evaluate((el) => getComputedStyle(el).transitionDuration)).toBe("0s");
    expect(await marker.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return document.elementFromPoint(r.x+r.width/2,r.y+r.height/2)?.closest(".scene-overlay") === null;
    })).toBe(true);
    const screenshot = info.outputPath("mobile-pointer.png");
    await page.screenshot({path:screenshot});
    await info.attach("mobile-pointer",{path:screenshot,contentType:"image/png"});
    await page.getByLabel("Missing angle").tap();
    await expect(page.getByLabel("Missing angle")).toBeFocused();
    await page.getByLabel("Missing angle").fill("50");
    await page.getByRole("button",{name:"Check",exact:true}).tap();
    await expect(page.getByRole("link",{name:"Continue",exact:true})).toBeVisible();
    expect(await page.evaluate(() => window.buddyProbe.mic)).toBe(0);
  } finally { await context.close(); }
});

test("account mode survives fresh sign-in, controls narration independently of the mic, and preserves navigation", async ({page,context,browser,baseURL}) => {
  test.setTimeout(60000);
  const url = new URL(process.env.DATABASE_URL!);
  expect([url.hostname,url.pathname]).toEqual(["127.0.0.1","/eden_test"]);
  const origin=baseURL!, email=randomUUID()+"@eden.test", password=randomUUID()+randomUUID();
  await observe(context);
  await login(context,origin,email,password,true);
  const headers={Origin:origin};
  const profile = await context.request.put("/api/v1/me/profile",{headers,data:{trackCode:"BECE",subjectCode:"mathematics",topicId:"bece-geometry",experience:"REVISING",consent:true}});
  expect(profile.ok()).toBe(true);
  expect((await profile.json()).audioEnabled).toBe(true);
  const start=await context.request.post("/api/v1/attempts",{headers,data:{lessonVersionId:"lesson-bece-angles-001-v1",mode:"LEARN",key:randomUUID()}});
  expect(start.ok()).toBe(true);
  const {id}=await start.json();
  await page.goto("/lesson/"+id);
  await expect.poll(() => page.evaluate(() => window.buddyProbe.spoken.join(" "))).toContain("missing angle");
  await expect(page.getByTestId("tutor-pointer")).toHaveAttribute("data-target","lesson.question");
  expect(await page.evaluate(() => window.buddyProbe.mic)).toBe(0);
  await page.getByRole("button",{name:"Ask EDEN tutor"}).click();
  expect(await page.evaluate(() => window.buddyProbe.mic)).toBe(0);
  await page.getByRole("button",{name:"Use microphone"}).click();
  expect(await page.evaluate(() => window.buddyProbe.mic)).toBe(1);
  await mode(page).selectOption("OFF");
  expect(await page.evaluate(() => window.buddyProbe.aborts)).toBeGreaterThan(0);
  const db=database();
  await expect.poll(async () => (await db.learnerProfile.findFirst({where:{user:{email}}}))?.buddyMode).toBe("OFF");
  for (const v of ["40","41","42"]) await wrong(page,v);
  await expect.poll(async () => (await db.attempt.findUnique({where:{id}}))?.submissions).toBe(3);
  expect((await db.attempt.findUniqueOrThrow({where:{id}})).hintCount).toBe(0);
  expect(await db.tutorSession.count({where:{attemptId:id}})).toBe(0);
  await page.getByRole("button",{name:"Exit lesson"}).click();
  await expect(page).not.toHaveURL(/\/lesson\/[a-z0-9]+$/);
  const fresh=await browser.newContext({baseURL});
  try {
    await observe(fresh);
    await login(fresh,origin,email,password);
    const p=await fresh.newPage();
    await p.goto("/lesson/"+id);
    await expect(mode(p)).toHaveValue("OFF");
    await expect(p.locator(".buddy-face,.scene-overlay,.question-guide")).toHaveCount(0);
    expect(await p.evaluate(() => window.buddyProbe.spoken)).toEqual([]);
    await mode(p).selectOption("QUIET");
    await expect(p.getByRole("button",{name:"Guide me"})).toBeVisible();
    await p.goto("/sample");
    await expect(mode(p)).toHaveValue("QUIET");
    await p.goto("/lesson/"+id);
    await p.getByRole("button",{name:"Ask EDEN tutor"}).click();
    let committed!: (ok: boolean) => void, release!: () => void;
    const received = new Promise<boolean>((resolve) => { committed = resolve; });
    const gate = new Promise<void>((resolve) => { release = resolve; });
    await p.route("**/events",async (route) => {
      if (route.request().postDataJSON().action.kind !== "ask") return route.continue();
      const reply = await route.fetch();
      committed(reply.ok());
      await gate;
      if (!p.isClosed()) await route.fulfill({response:reply}).catch(() => {});
    });
    try {
      await p.getByLabel("Your question").fill("Show me a step");
      await p.getByRole("button",{name:"Send",exact:true}).click();
      expect(await received).toBe(true);
      await mode(p).selectOption("OFF");
      await wrong(p,"43");
      await expect.poll(async () => (await db.attempt.findUnique({where:{id}}))?.submissions).toBe(4);
      await expect(p.locator(".scene-overlay,.caption,.desk")).toHaveCount(0);
      const saved = await db.attempt.findUniqueOrThrow({where:{id}});
      const offlineHint = {eventId:randomUUID(),expectedRevision:saved.revision,buddyMode:"QUIET",action:{kind:"hint"}};
      for (let i=0; i<2; i++) {
        const reply=await fresh.request.post("/api/v1/attempts/"+id+"/events",{headers,data:offlineHint});
        expect(reply.ok()).toBe(true);
        const receipt=await reply.json();
        expect(receipt.plan).toBeUndefined();
        expect(receipt.state.revision).toBe(saved.revision+1);
        expect(receipt.state.hintCount).toBe(saved.hintCount);
      }
    } finally { release(); }
  } finally { await fresh.close(); }
});


test("hands-free silence resumes listening instead of terminating the session", async ({page,context,baseURL}) => {
  await observe(context);
  const origin=baseURL!, email=randomUUID()+"@eden.test", password=randomUUID()+randomUUID();
  await login(context,origin,email,password,true);
  const headers={Origin:origin};
  const profile=await context.request.put("/api/v1/me/profile",{headers,data:{trackCode:"BECE",subjectCode:"mathematics",topicId:"bece-geometry",experience:"REVISING",consent:true}});
  expect(profile.ok()).toBe(true);
  const start=await context.request.post("/api/v1/attempts",{headers,data:{lessonVersionId:"lesson-bece-angles-001-v1",mode:"LEARN",key:randomUUID()}});
  expect(start.ok()).toBe(true);
  const {id}=await start.json();
  await page.goto("/lesson/"+id);
  await page.getByRole("button",{name:"Ask EDEN tutor"}).click();
  await page.getByLabel("Hands-free conversation").check();
  await page.getByRole("button",{name:"Use microphone"}).click();
  await expect.poll(()=>page.evaluate(()=>window.buddyProbe.mic)).toBe(1);
  await page.evaluate(()=>window.buddyProbe.speechError?.("no-speech"));
  await expect.poll(()=>page.evaluate(()=>window.buddyProbe.mic)).toBe(2);
  await expect(page.getByRole("button",{name:"End voice session"})).toBeVisible();
  await page.evaluate(()=>window.buddyProbe.speechError?.("no-speech"));
  await expect.poll(()=>page.evaluate(()=>window.buddyProbe.mic)).toBe(3);
  await page.evaluate(()=>window.buddyProbe.speechError?.("not-allowed"));
  await expect(page.getByText("Microphone permission was declined. You can type instead.")).toBeVisible();
  await expect(page.getByRole("button",{name:"Use microphone"})).toBeVisible();
});
