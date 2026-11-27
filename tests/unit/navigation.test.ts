import { test } from "node:test";
import assert from "node:assert/strict";
import {
  authDestination,
  learningDestination,
  withDestination,
} from "../../src/navigation";
import { matchesAuthOrigin, requestOrigin } from "../../src/server/origin";

test("account and onboarding returns accept only EDEN learner pages", () => {
  for (const path of [
    "/",
    "/home",
    "/sample/complete",
    "/practice?subject=english",
    "/subjects/mathematics",
    "/lesson/old-attempt_1",
    "/mocks/mock1",
  ])
    assert.equal(learningDestination(path), path);
  for (const path of [
    undefined,
    ["/sample"],
    "https://other.invalid",
    "//other.invalid",
    "/another-app",
    "/api/auth/signin",
    "/lesson/../other",
    "/%2fother",
    "/home?next=/signin",
    "/lesson/a\\b",
  ])
    assert.equal(learningDestination(path), "/home");
  assert.equal(withDestination("/signin", "/home"), "/signin");
  assert.equal(
    learningDestination(
      "/onboarding?step=subjects&track=BECE&subject=mathematics&next=https://other.invalid&name=ignored",
    ),
    "/onboarding?track=BECE&step=subjects&subject=mathematics",
  );
  assert.equal(
    withDestination("/onboarding", "/lesson/old-1"),
    "/onboarding?next=%2Flesson%2Fold-1",
  );
});

test("Auth.js absolute and relative callbacks return to the configured learner origin", () => {
  const origin = "http://127.0.0.1:3215";
  assert.equal(authDestination("/lesson/abc", origin), origin + "/lesson/abc");
  assert.equal(
    authDestination(origin + "/lesson/abc", origin),
    origin + "/lesson/abc",
  );
  for (const value of [
    "http://127.0.0.1:3217/home",
    origin + "/other-product",
    "//other.invalid/",
  ])
    assert.equal(authDestination(value, origin), origin + "/home");
});

test("OAuth requires the actual request host, protocol and port to match", () => {
  const headers = new Headers({
    host: "localhost:3217",
    "x-forwarded-proto": "http",
    "x-forwarded-host": "127.0.0.1:3215",
  });
  const active = requestOrigin(headers);
  assert.equal(active, "http://localhost:3217");
  assert.equal(matchesAuthOrigin(active, "http://127.0.0.1:3215"), false);
  assert.equal(matchesAuthOrigin(active, "https://localhost:3217"), false);
  assert.equal(matchesAuthOrigin(active, "http://localhost:3217"), true);
  assert.equal(matchesAuthOrigin(active, null), false);
});
