import assert from "node:assert/strict";
import {test} from "node:test";
import {issueSimulation,verifySimulation} from "../../src/server/simulation-questions";
test("signed question parameters cannot be changed by a student or another owner",()=>{
  const prior=process.env.AUTH_SECRET;
  process.env.AUTH_SECRET="eden-test-secret-not-a-production-credential";
  try {
    const q=issueSimulation("a",{examLevel:"WASSCE",subject:"Physics",topic:"pulley",engineType:"pulley"});
    const changed=verifySimulation("a",{...q,parameters:{loadMassKg:1},targetState:{effortForceN:1}});
    assert.deepEqual(changed.parameters,q.parameters);
    assert.deepEqual(changed.targetState,q.targetState);
    assert.throws(()=>verifySimulation("b",q));
    assert.throws(()=>verifySimulation("a",{...q,questionToken:q.questionToken+"x"}));
  } finally {if(prior===undefined)delete process.env.AUTH_SECRET;else process.env.AUTH_SECRET=prior;}
});
