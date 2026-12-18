import { expect } from "@playwright/test";
import { test, db } from "./student-fixture";
import { visibleVersions } from "../../src/server/catalogue";
import { privacyVersion } from "../../src/lesson/contracts";

test("weekly leaders, direct Buddy question and a saved fractions lesson", async ({page, student}, info) => {
  test.setTimeout(120_000);
  const guests: string[] = [];
  const errors: string[] = [];
  page.on("pageerror", error => errors.push(error.message));
  try {
    for (const [count, trackCode] of [[6,"NPSE"],[5,"BECE"],[4,"WASSCE"],[3,"NPSE"]] as const) {
      const versions = await db.lessonVersion.findMany({ where: { ...visibleVersions(), lesson: { topic: { trackCode } } },
        distinct: ["lessonId"], take: count, select: {id:true,lesson:{select:{topic:true}}} });
      expect(versions).toHaveLength(count);
      const topic = versions[0].lesson.topic;
      const {id} = await db.user.create({ data:{ name:"Private example learner", profile:{ create:{
        trackCode, subjectCode:topic.subjectCode, topicId:topic.id, experience:"REVISING",
        consentVersion:privacyVersion, consentAt:new Date(),
      }}} });
      guests.push(id);
      await db.attempt.createMany({data:versions.map(v => ({ userId:id, lessonVersionId:v.id, mode:"LEARN", completedAt:new Date(), score:1 }))});
    }
    await page.goto("/home");
    const ask=page.getByTestId("tutor-ask-input");
    const leaders=page.getByRole("region",{name:"Weekly leaders"});
    await expect(ask).toBeVisible();
    await expect(leaders.getByRole("listitem")).toHaveCount(3);
    await expect(leaders).not.toContainText("Private example learner");
    await expect(leaders).not.toContainText(guests[0]);
    for(const width of [1366,1280,768,390,360,320]) {
      await page.setViewportSize({width,height:width===320 ? 640 : width===1366 ? 768 : 850});
      await expect(ask).toBeInViewport({ratio:1});
      await expect.poll(()=>page.evaluate(()=>document.querySelector('[data-testid=tutor-dock]')!.getBoundingClientRect().top >= document.querySelector(".student-shell")!.getBoundingClientRect().bottom-1)).toBe(true);
      await page.screenshot({path:info.outputPath("overview-"+width+".png")});
    }
    await leaders.getByRole("button",{name:"Show more leaders"}).click();
    expect(await leaders.getByRole("listitem").count()).toBeGreaterThan(3);
    await leaders.locator("summary").first().click();
    await expect(leaders.getByText(/Rank 1 · .*subject.*active/)).toBeVisible();
    await leaders.getByRole("button",{name:"Show top three"}).click();
    await page.getByTestId("tutor-settings-button").click();
    await page.getByLabel("Use a still character").check();
    await page.keyboard.press("Escape");
    await ask.fill("Teach me fractions");
    await ask.press("Enter");
    await expect(page.getByRole("heading",{name:/learn about fractions/})).toBeVisible();
    await page.screenshot({path:info.outputPath("choice.png")});
    await page.getByRole("button",{name:/Start from the beginning/}).click();
    const board=page.getByTestId("class-board");
    const cursor=page.getByTestId("board-pencil");
    await expect(board).toBeVisible();
    await expect(cursor).toHaveCSS("opacity","1");
    const before=await cursor.evaluate(el=>el.style.transform);
    await expect.poll(()=>cursor.evaluate(el=>el.style.transform)).not.toBe(before);
    await board.getByLabel("Board speed").selectOption("2");
    expect((await board.getByRole("group",{name:"Board controls"}).boundingBox())!.height).toBeLessThan(54);
    expect((await cursor.locator("span").boundingBox())!.height).toBeLessThan(30);
    await page.screenshot({path:info.outputPath("cursor.png")});
    await expect(board.getByTestId("concept-review")).toBeVisible({timeout:55000});
    await page.screenshot({path:info.outputPath("review.png")});
    await board.getByRole("button",{name:/ready to practise/}).click();
    await board.getByTestId("board-opt-one").click();
    await expect(board.getByTestId("board-hint")).toContainText("Count every");
    await board.getByTestId("board-opt-six").click();
    await board.getByTestId("board-input").fill("2/5");
    await page.screenshot({path:info.outputPath("practice.png")});
    await board.getByTestId("board-check").click();
    await expect(board.getByTestId("board-finished")).toContainText("1 of 2");
    await expect.poll(()=>db.attempt.count({where:{userId:student, lessonVersionId:"class-v5-maths-fraction-basics", completedAt:{not:null}}})).toBe(1);
    await page.emulateMedia({reducedMotion:"reduce"});
    await board.getByRole("button",{name:/Next · Equivalent fractions/}).click();
    await expect(board.getByRole("heading",{name:"Equivalent fractions"})).toBeVisible();
    await expect(cursor).toHaveCSS("opacity","0");
    await board.getByTestId("board-exit").click();
    await expect(page.getByRole("heading",{name:/learn about fractions/})).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    await db.user.deleteMany({where:{id:{in:guests}}});
  }
});

test("student pages fit narrow phones, landscape, tablets and laptops", async ({page,student},info)=>{
  expect(student).toBeTruthy();
  test.setTimeout(240000);
  const issues:string[]=[];
  page.on("pageerror", e=>issues.push(e.message));
  for(const route of ["/home","/subjects","/subjects/manage","/subjects/mathematics","/practice","/practice?view=bank","/practice?view=labs","/practice?view=labs&lab=biology","/class","/class/board?level=Primary+6&subject=math&topic=Place+Value","/practice/simulations","/results","/account","/mocks","/sample","/practice/physics","/onboarding","/"]){
    const response = await page.goto(route);
    expect(response?.ok(),route).toBe(true);
    await expect(page.locator("main:not([aria-busy=true])").first()).toBeVisible();
    await page.evaluate(()=>document.fonts.ready.then(()=>true));
    for(const [width,height] of [[320,568],[360,780],[390,844],[667,375],[768,1024],[1366,768]]) {
      await page.setViewportSize({width,height});
      await page.evaluate(()=>new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve))));
      const problems=await page.evaluate(()=>{
        const errors:string[]=[];
        for(const el of document.querySelectorAll("html, .student-shell, main, .eden-assistant, .eden-dock, .eden-ask")) {
          if(el.clientWidth && el.scrollWidth > el.clientWidth + 2) errors.push(el.tagName+"."+el.className+" "+el.scrollWidth+">"+el.clientWidth);
        }
        for (const button of document.querySelectorAll<HTMLElement>('#panel-chemistry button[data-testid^="lab-"]')) {
          const panel = button.closest("#panel-chemistry")!.getBoundingClientRect();
          const rect = button.getBoundingClientRect();
          if (rect.left < panel.left || rect.right > panel.right || button.scrollWidth > button.clientWidth + 2) {
            errors.push("Overflow in " + button.dataset.testid);
          }
        }
        const input=document.querySelector<HTMLElement>('[data-testid=tutor-ask-input]');
        if(input?.offsetWidth && input.offsetWidth<75) errors.push("short input "+input.offsetWidth);
        return errors;
      });
      if(problems.length)issues.push(route+" "+width+" "+problems.join(", "));
      if(width===320||width===360||width===1366||problems.length)await page.screenshot({path:info.outputPath(route.replace(/\W+/g,"-")+width+".png")});
    }
  }
  expect(issues).toEqual([]);
});
