import assert from "node:assert/strict";
import {test} from "node:test";
import {deriveTargetState,evaluateSimulation,graphPoints} from "../../src/lesson/simulation";
import {generateQuestion} from "../../src/lesson/simulation/questions";
import {respondAsTutor} from "../../src/lesson/simulation/tutor";
import {engineTypeSchema} from "../../src/lesson/simulation/contracts";

test("physics engines recompute targets and reject invalid parameters",()=>{
  assert.equal(deriveTargetState("pulley",{loadMassKg:60,velocityRatio:3}).effortForceN,200);
  assert.throws(()=>deriveTargetState("pulley",{loadMassKg:60,velocityRatio:3,efficiency:0}));
  assert.equal(deriveTargetState("hydraulic_jack",{smallPistonAreaCm2:5,largePistonAreaCm2:50,loadForceN:1000}).pumpForceN,100);
  assert.equal(deriveTargetState("lever_moments",{loadForceN:100,loadDistanceM:2,effortDistanceM:4}).effortForceN,50);
  assert.equal(deriveTargetState("ohms_circuit",{supplyVoltageV:12,resistorsOhms:[6,6],topology:"parallel"}).currentAmps,4);
  assert.throws(()=>deriveTargetState("ohms_circuit",{supplyVoltageV:12,resistorsOhms:[0,6],topology:"parallel"}));
  assert.deepEqual(deriveTargetState("algebra_area",{a:2,b:3}),{linearCoefficient:5,constant:6});
});
test("generated targets grade all seven engines and are not trusted from the client",()=>{
  for(const engineType of engineTypeSchema.options){
    const state=generateQuestion({examLevel:"WASSCE",subject:"Mathematics",topic:"practice",engineType},()=>0.4);
    const correct={...state,studentState:state.targetState,targetState:{fake:1}};
    assert.equal(evaluateSimulation(correct).correct,true,engineType);
    assert.equal(respondAsTutor({simulationState:correct,mode:"why"}).mood,"speaking");
    const hint=respondAsTutor({simulationState:{...state,studentState:{},attemptCount:2},mode:"hint"});
    assert.ok(hint.remediationDrill,engineType);
    assert.ok(hint.speechText.split(/\s+/).length<=25);
  }
  assert.equal(graphPoints({shape:"circle",h:0,k:0,r:3}).length,65);
});
