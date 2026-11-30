import assert from "node:assert/strict";
import { test } from "node:test";
import { voiceRequest, synthesizeVoice } from "../../src/server/voice-provider";
test("ElevenLabs uses server credentials, voice ID and the TTS contract",async()=>{
 const env={EDEN_TTS_MODE:"provider",EDEN_TTS_PROVIDER:"elevenlabs",ELEVENLABS_API_KEY:"fixture",ELEVENLABS_VOICE_ID:"voice123"};
 const config=voiceRequest(env);
 assert.ok(config);
 assert.equal(config.url,"https://api.elevenlabs.io/v1/text-to-speech/voice123?output_format=mp3_22050_32");
 assert.equal(new Headers(config.headers as Record<string,string>).get("xi-api-key"),"fixture");
 assert.deepEqual(config.payload("Hint"),{text:"Hint",model_id:"eleven_flash_v2_5"});
 const response=await synthesizeVoice("Hint",new AbortController().signal,config,async()=>new Response("fixture",{headers:{"Content-Type":"audio/mpeg"}}));
 assert.equal(response.headers.get("content-type"),"audio/mpeg");
 assert.equal(voiceRequest({...env,EDEN_TTS_MODE:"device"}),null);
 assert.equal(voiceRequest({...env,ELEVENLABS_VOICE_ID:"../bad"}),null);
});
