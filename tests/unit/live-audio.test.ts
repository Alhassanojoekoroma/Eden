import { test } from "node:test";
import assert from "node:assert/strict";
import { encodePcm,decodePcm,pcmRate } from "../../src/lesson/live-audio";
test("live audio format is bounded to supported PCM rates",()=>{
 assert.equal(pcmRate("pcm_16000"),16000);
 assert.equal(pcmRate("ulaw_8000"),undefined);
 const source=new Float32Array([-1,-1,0,0,.5,.5,1,1]);
 const decoded=decodePcm(encodePcm(source,32000,16000));
 assert.equal(decoded.length,4);assert.equal(decoded[0],-1);assert.equal(decoded[1],0);
 assert.ok(Math.abs(decoded[2]-.5)<.001);assert.ok(decoded[3]>.99);
});
