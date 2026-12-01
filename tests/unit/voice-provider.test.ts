import assert from "node:assert/strict";
import { test } from "node:test";
import { voiceRequest, synthesizeVoice } from "../../src/server/voice-provider";
test("ElevenLabs uses server credentials, voice ID and the TTS contract",async()=>{
 const env={EDEN_TTS_MODE:"provider",EDEN_TTS_PROVIDER:"elevenlabs",ELEVENLABS_API_KEY:"fixture",ELEVENLABS_VOICE_ID:"voice123"};
 const config=voiceRequest(env);
 assert.ok(config);
 assert.equal(config.url,"https://api.elevenlabs.io/v1/text-to-speech/voice123?output_format=mp3_22050_32");
 assert.equal(new Headers(config.headers).get("xi-api-key"),"fixture");
 assert.deepEqual(config.payload("Hint"),{text:"Hint",model_id:"eleven_flash_v2_5"});
 const response=await synthesizeVoice("Hint",new AbortController().signal,config,async()=>new Response("fixture",{headers:{"Content-Type":"audio/mpeg"}}));
 assert.equal(response.headers.get("content-type"),"audio/mpeg");
 assert.equal(voiceRequest({...env,EDEN_TTS_MODE:"device"}),null);
 assert.equal(voiceRequest({...env,ELEVENLABS_VOICE_ID:"../bad"}),null);
});


test("question narration has a bounded longer limit without relaxing ordinary hint limits",async()=>{
 const config=voiceRequest({EDEN_TTS_MODE:"provider",EDEN_TTS_PROVIDER:"elevenlabs",ELEVENLABS_API_KEY:"fixture",ELEVENLABS_VOICE_ID:"voice123"});
 assert.ok(config);
 const signal=new AbortController().signal;
 const mock=async()=>new Response("fixture",{headers:{"Content-Type":"audio/mpeg"}});
 await assert.rejects(synthesizeVoice("x".repeat(181),signal,config,mock));
 assert.equal((await synthesizeVoice("x".repeat(181),signal,config,mock,1600)).headers.get("content-type"),"audio/mpeg");
 await assert.rejects(synthesizeVoice("x".repeat(1601),signal,config,mock,1600));
});
