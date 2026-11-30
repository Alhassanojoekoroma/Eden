import test from "node:test";
import assert from "node:assert/strict";
import { library } from "../../src/server/library";
import { mockLibrary } from "../../src/server/mock-content";
import { emptyState, validInput } from "../../src/lesson/contracts";
import { evaluate } from "../../src/server/engine";
import {
  tutorReply,
  questionIntent,
  modelReply,
} from "../../src/server/dialogue";
import { validatePlan } from "../../src/lesson/visual";

test("eight widget types and nine track-subject paths grade their original versioned material", () => {
  assert.equal(new Set(library.map((f) => f.lesson.widgetType)).size, 8);
  assert.equal(new Set(library.map((f) => f.track + "/" + f.subject)).size, 9);
  assert.equal(new Set(library.map((f) => f.lesson.id)).size, 14);
  assert.equal(mockLibrary.length, 12);
  for (const f of [...library, ...mockLibrary]) {
    const answers =
      f.lesson.widgetType === "fraction_shading" ? ["1110"] : f.rubric.expected;
    for (const answer of answers) {
      assert.ok(validInput(f.lesson, answer), f.lesson.id);
      assert.ok(evaluate(f.lesson, f.rubric, answer));
    }
    assert.equal(validInput(f.lesson, "unrecognised input"), false);
  }
});
test("partial sequences, graphs and matches can be saved before a complete answer is checked", () => {
  for (const [id, partial, wrong] of [
    ["npse-materials", "_,2,_", "0,0,1"],
    ["wassce-gradient", "1,2", "9,9|4,5"],
    ["wassce-order", "1,0", "1,1,0"],
  ]) {
    const { lesson } = library.find((f) => f.topicId === id)!;
    assert.equal(validInput(lesson, partial, true), true);
    assert.equal(validInput(lesson, partial), false);
    assert.equal(validInput(lesson, wrong, true), false);
  }
});
test("dialogue uses the question, current answer and prior cue and executes only a validated proposal", async () => {
  const f = library.find((v) => v.topicId === "npse-plant")!;
  const state = {
    ...emptyState("sample", "LEARN"),
    revision: 3,
    answer: "Stem",
  };
  const ask = {
    kind: "ask",
    text: "Why is my label wrong?",
    via: "voice",
  } as const;
  const guided = await tutorReply(
    f.lesson,
    f.rubric,
    state,
    ask,
    ["Look below the soil line."],
    async (ctx) => {
      assert.equal(ctx.question, ask.text);
      assert.equal(ctx.visibleAnswer, "Stem");
      assert.equal(ctx.priorCaptions.length, 1);
      assert.equal(JSON.stringify(ctx).includes("email"), false);
      return {
        caption: "Look below the soil line.",
        targetId: "focus-region",
        gesture: "highlight",
      };
    },
  );
  assert.equal(guided.source, "model");
  assert.ok(
    validatePlan(
      guided.plan,
      f.lesson,
      3,
      "Look below the soil line.",
      "LEARN",
    ),
  );
  for (const reply of [
    {
      caption: "Look below the soil line.",
      targetId: "missing",
      gesture: "highlight",
    },
    {
      caption: "The answer is Roots.",
      targetId: "focus-region",
      gesture: "highlight",
    },
    { caption: "Use online help.", targetId: "focus-region", gesture: "run" },
  ]) {
    assert.equal(
      (await tutorReply(f.lesson, f.rubric, state, ask, [], async () => reply))
        .source,
      "static",
    );
  }
  assert.equal(
    (await tutorReply(f.lesson, f.rubric, state, ask, [])).source,
    "static",
  );
  await assert.rejects(
    tutorReply(f.lesson, f.rubric, { ...state, mode: "EXAM" }, ask, []),
    { code: "TUTOR_DISABLED" },
  );
});
test("the configured chat adapter sends the exercise context over HTTPS and parses a structured reply", async (t) => {
  const saved = {
    TUTOR_ENDPOINT: process.env.TUTOR_ENDPOINT,
    TUTOR_API_KEY: process.env.TUTOR_API_KEY,
    TUTOR_MODEL: process.env.TUTOR_MODEL,
  };
  const token = crypto.randomUUID();
  Object.assign(process.env, {
    TUTOR_ENDPOINT: "https://service.invalid/chat",
    TUTOR_API_KEY: token,
    TUTOR_MODEL: "fixture",
  });
  const ctx = {
    question: "What should I look at?",
    lesson: "Plants",
    task: "Label the plant.",
    visibleAnswer: "Stem",
    mode: "LEARN",
    priorCaptions: [],
    hints: ["Look below the soil."],
    scene: [{ id: "focus-region", label: "Outlined plant part" }],
  };
  const proposal = {
    caption: "Look below the soil.",
    targetId: "focus-region",
    gesture: "outline",
  };
  try {
    const http = t.mock.method(
      globalThis,
      "fetch",
      async (url: RequestInfo | URL, init?: RequestInit) => {
        assert.equal(String(url), "https://service.invalid/chat");
        assert.equal(init?.method, "POST");
        assert.equal(init?.redirect, "error");
        const payload = JSON.parse(String(init?.body));
        assert.deepEqual(JSON.parse(payload.messages[1].content), ctx);
        assert.equal(
          new Headers(init?.headers).get("Authorization") === "Bearer " + token,
          true,
        );
        assert.equal(payload.model, "fixture");
        return Response.json({
          choices: [{ message: { content: JSON.stringify(proposal) } }],
        });
      },
    );
    assert.deepEqual(await modelReply(ctx), proposal);
    assert.equal(http.mock.callCount(), 1);
    process.env.TUTOR_ENDPOINT = "http://service.invalid/chat";
    await assert.rejects(modelReply(ctx));
    assert.equal(http.mock.callCount(), 1);
  } finally {
    for (const [name, value] of Object.entries(saved)) {
      if (value === undefined) delete process.env[name];
      else process.env[name] = value;
    }
  }
});
test("personal or unrelated questions stay inside the authored lesson", async () => {
  const f = library.find((v) => v.topicId === "npse-plant")!;
  assert.equal(questionIntent("my phone is 0123456789"), "redirect");
  const r = await tutorReply(
    f.lesson,
    f.rubric,
    emptyState("x", "LEARN"),
    { kind: "ask", via: "text", text: "My name is Example" },
    [],
    () => {
      throw Error("Unexpected provider call");
    },
  );
  assert.equal(r.source, "static");
  assert.match(JSON.stringify(r.plan), /stay with this exercise/);
  assert.doesNotMatch(JSON.stringify(r.plan), /Example/);
});
