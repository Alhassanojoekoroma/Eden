// Only these learner pages can be resumed after an account or consent check.
function learnerPage(value: unknown): string {
  if (
    typeof value === "string" &&
    (/^\/(?:home|class|onboarding|account|subjects|practice|mocks|results|sample)?$/.test(
      value,
    ) ||
      /^\/(?:lesson|mocks|subjects)\/[a-zA-Z0-9_-]{1,100}$/.test(value) ||
      /^\/lesson\/[\w-]{1,100}\/overview$/.test(value) ||
      /^\/subjects\/[a-z0-9-]{1,60}\?(?:lesson|after)=[a-z0-9-]{1,100}(?:&track=(?:NPSE|BECE|WASSCE))?$/.test(
        value,
      ) ||
      /^\/practice\?subject=[a-z0-9-]{1,60}$/.test(value) ||
      /^\/class(?:\/board)?\?(?:level|subject|topic|start)=[\w%+.,=&\x27-]{1,480}$/.test(value) ||
      /^\/practice\/(?:physics|chemistry|biology|simulations)$/.test(value) ||
      /^\/practice\?view=(?:labs|bank)(?:&lab=(?:biology|chemistry))?$/.test(value) ||
      value === "/sample/complete")
  )
    return value;
  return "/home";
}

// A re-login may interrupt the two-step form. Carry only its public selections
// and one learner destination. Consent and display names stay out of the URL.
export function onboardingDestination(params: URLSearchParams) {
  const query = new URLSearchParams();
  const next = learnerPage(params.get("next"));
  if (next !== "/home" && next !== "/onboarding") query.set("next", next);
  for (const [key, pattern] of [
    ["track", /^(NPSE|BECE|WASSCE)$/],
    ["step", /^subjects$/],
    ["subject", /^[a-z0-9 -]{1,60}$/],
    ["also", /^(?:[a-z0-9 -]{1,60}(?:,[a-z0-9 -]{1,60})*)?$/],
  ] as const) {
    const value = params.get(key);
    if (value !== null && pattern.test(value)) query.set(key, value);
  }
  return query.size ? "/onboarding?" + query : "/onboarding";
}

export function learningDestination(value: unknown): string {
  if (
    typeof value === "string" &&
    value.length < 1024 &&
    value.startsWith("/onboarding?")
  )
    return onboardingDestination(
      new URLSearchParams(value.slice("/onboarding?".length)),
    );
  return learnerPage(value);
}

export function withDestination(page: string, value: unknown) {
  const next = learningDestination(value);
  return next === "/home" ? page : page + "?next=" + encodeURIComponent(next);
}

export function authDestination(url: string, baseUrl: string) {
  const origin = new URL(baseUrl).origin;
  // Auth.js supplies both relative callbacks and previously stored absolute ones.
  const path = url.startsWith(origin + "/") ? url.slice(origin.length) : url;
  return origin + learningDestination(path);
}

export const subjectPath = (code: string) =>
  "/subjects/" + encodeURIComponent(code.replaceAll(" ", "-"));
export const exercisePath = (id: string) => "/lesson/" + encodeURIComponent(id);
export const xpPerLesson = 10;

export function lessonPaths(
  attempt: string,
  version: string,
  subject: string,
  track: string,
  mode: string,
  startingLesson?: string,
) {
  const exercise = exercisePath(attempt);
  const subjectUrl = subjectPath(subject);
  const roadmap = (key: "lesson" | "after") =>
    subjectUrl + "?" + new URLSearchParams({ [key]: version, track });
  const onRoadmap = mode === "LEARN" && /^(?:course|lesson)-/.test(version);
  const parent = startingLesson
    ? subjectUrl + "?" + new URLSearchParams({ lesson: startingLesson, track })
    : onRoadmap
      ? roadmap("lesson")
      : "/practice?subject=" + encodeURIComponent(subject.replaceAll(" ", "-"));
  return {
    exercise,
    startingCheck: Boolean(startingLesson),
    overview: exercise + "/overview",
    parent,
    next: onRoadmap ? roadmap("after") : parent,
  };
}
