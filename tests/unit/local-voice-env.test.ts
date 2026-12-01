import assert from "node:assert/strict";
import { test } from "node:test";
// @ts-expect-error Local configuration loader is plain JavaScript.
import { localVoiceEnv } from "../../scripts/local-voice-env.mjs";

test("local presentation can load explicitly configured live-call settings", () => {
  const previousMode = process.env.EDEN_LIVE_MODE;
  const previousAgent = process.env.ELEVENLABS_AGENT_ID;
  process.env.EDEN_LIVE_MODE = "elevenlabs";
  process.env.ELEVENLABS_AGENT_ID = "agent-local-test";
  try {
    const config = localVoiceEnv();
    assert.equal(config.EDEN_LIVE_MODE, "elevenlabs");
    assert.equal(config.ELEVENLABS_AGENT_ID, "agent-local-test");
  } finally {
    if (previousMode === undefined) delete process.env.EDEN_LIVE_MODE;
    else process.env.EDEN_LIVE_MODE = previousMode;
    if (previousAgent === undefined) delete process.env.ELEVENLABS_AGENT_ID;
    else process.env.ELEVENLABS_AGENT_ID = previousAgent;
  }
});
