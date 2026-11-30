import { z } from "zod";
import { simulationStateSchema, type EngineType, type SimulationParameters, type SimulationState, type SimulationTarget } from "./contracts";

const positive = z.number().finite().gt(0).max(100000);
const nonnegative = z.number().finite().min(0).max(100000);
const bounded = z.number().finite().min(-100).max(100);
const pulley = z.strictObject({ loadMassKg: positive, gravity: positive.default(10), velocityRatio: z.int().min(1).max(5), efficiency: z.number().gt(0).max(1).default(1) });
const hydraulic = z.strictObject({ smallPistonAreaCm2: positive, largePistonAreaCm2: positive, loadForceN: positive });
const lever = z.strictObject({ pivotPosition: bounded.default(0), loadForceN: positive, loadDistanceM: positive, effortDistanceM: positive });
const circuit = z.strictObject({ supplyVoltageV: positive, resistorsOhms: z.array(positive).min(1).max(12), topology: z.enum(["series", "parallel"]) });
const algebra = z.strictObject({ a: z.int().min(0).max(20), b: z.int().min(0).max(20) });
const graph = z.strictObject({ shape: z.enum(["sqrt", "circle"]), a: bounded.default(1), h: bounded, k: bounded, r: positive.default(1) }).refine(p => p.shape !== "sqrt" || p.a !== 0);
const tokens = z.strictObject({ expectedTokens: z.string().min(1).max(120) });
const near = (actual: number, expected: number, relative = 0.02) => Math.abs(actual - expected) <= Math.max(Math.abs(expected) * relative, 1e-8);
export type SimulationEvaluation = { correct: boolean; target: SimulationTarget; metrics: Record<string, number>; discrepancy: string };
export function deriveTargetState(engine: EngineType, parameters: SimulationParameters): SimulationTarget {
  switch (engine) {
    case "pulley": { const p = pulley.parse(parameters); const load = p.loadMassKg * p.gravity; return { effortForceN: load / (p.velocityRatio * p.efficiency) }; }
    case "hydraulic_jack": { const p = hydraulic.parse(parameters); return { pumpForceN: p.loadForceN * p.smallPistonAreaCm2 / p.largePistonAreaCm2 }; }
    case "lever_moments": { const p = lever.parse(parameters); return { effortForceN: p.loadForceN * p.loadDistanceM / p.effortDistanceM }; }
    case "ohms_circuit": { const p = circuit.parse(parameters); const resistance = p.topology === "series" ? p.resistorsOhms.reduce((a,b) => a+b,0) : 1 / p.resistorsOhms.reduce((a,b) => a+1/b,0); return { targetResistanceOhms: resistance, currentAmps: p.supplyVoltageV/resistance }; }
    case "algebra_area": { const p = algebra.parse(parameters); return { linearCoefficient: p.a+p.b, constant: p.a*p.b }; }
    case "coordinate_graph": { const p = graph.parse(parameters); return p.shape === "circle" ? { h:p.h,k:p.k,r:p.r } : { h:p.h,k:p.k,a:p.a }; }
    case "token_slot": { const p = tokens.parse(parameters); return { tokens:p.expectedTokens }; }
  }
}
function input(state: SimulationState, key: string) {
  const v = state.studentState[key]; return typeof v === "number" && Number.isFinite(v) ? v : undefined;
}
export function evaluateSimulation(raw: SimulationState): SimulationEvaluation {
  const s = simulationStateSchema.parse(raw), t = deriveTargetState(s.engineType, s.parameters);
  const n = (key: string) => input(s,key);
  const equal = (key: string, tolerance = 0.02) => typeof t[key] === "number" && n(key) !== undefined && near(n(key)!, t[key], tolerance);
  const result = (correct: boolean, metrics: Record<string, number>, discrepancy: string): SimulationEvaluation => ({correct,target:t,metrics,discrepancy});
  switch(s.engineType) {
    case "pulley": { const p = pulley.parse(s.parameters), effort = nonnegative.parse(n("effortForceN") ?? 0), load = p.loadMassKg*p.gravity, travel = nonnegative.parse(n("ropeDisplacementM") ?? 0);
      return result(equal("effortForceN"), {loadN:load,idealEffortN:load/p.velocityRatio, actualEffortN:Number(t.effortForceN), mechanicalAdvantage:effort>0?load/effort:0, loadDisplacementM:travel/p.velocityRatio}, "rope-sharing"); }
    case "hydraulic_jack": { const p=hydraulic.parse(s.parameters), pump=nonnegative.parse(n("pumpForceN")??0), pressure=pump/p.smallPistonAreaCm2, force=pressure*p.largePistonAreaCm2;
      return result(force>=p.loadForceN, {pressureNPerCm2:pressure,pressurePa:pressure*10000,outputForceN:force,largeDisplacementM:nonnegative.parse(n("smallDisplacementM")??0)*p.smallPistonAreaCm2/p.largePistonAreaCm2}, "pressure-transfer"); }
    case "lever_moments": { const p=lever.parse(s.parameters), effort=nonnegative.parse(n("effortForceN")??0), distance=positive.parse(n("effortDistanceM")??p.effortDistanceM), clockwise=p.loadForceN*p.loadDistanceM, anticlockwise=effort*distance;
      return result(near(anticlockwise,clockwise),{clockwiseMomentNm:clockwise,anticlockwiseMomentNm:anticlockwise}, "moment-balance"); }
    case "ohms_circuit": { const p=circuit.parse(s.parameters); const resistance=n("targetResistanceOhms"), current=n("currentAmps");
      return result((resistance!==undefined||current!==undefined)&&(resistance===undefined||equal("targetResistanceOhms"))&&(current===undefined||equal("currentAmps")), {equivalentResistanceOhms:Number(t.targetResistanceOhms),currentAmps:Number(t.currentAmps),studentCurrentAmps:resistance!==undefined&&resistance>0?p.supplyVoltageV/resistance:0}, "resistance-topology"); }
    case "algebra_area": { const p=algebra.parse(s.parameters); return result(equal("linearCoefficient",0)&&equal("constant",0), {squareCoefficient:1,linearCoefficient:p.a+p.b,constant:p.a*p.b}, "area-distribution"); }
    case "coordinate_graph": { const p=graph.parse(s.parameters); return result(equal("h",0.001)&&equal("k",0.001)&&equal(p.shape==="circle"?"r":"a",0.001), {}, "graph-transform"); }
    case "token_slot": return result(typeof s.studentState.tokens==="string"&&s.studentState.tokens.trim()===t.tokens,{}, "token-order");
  }
}
export function graphPoints(parameters: SimulationParameters, student?: SimulationState["studentState"]) {
  const p=graph.parse(parameters);
  const val=(key:"h"|"k"|"a"|"r")=>typeof student?.[key]==="number"?Number(student[key]):p[key];
  const h=val("h"),k=val("k"),a=val("a"),r=val("r");
  return p.shape==="circle" ? Array.from({length:65},(_,i)=>({x:h+r*Math.cos(i*Math.PI/32),y:k+r*Math.sin(i*Math.PI/32)})) :
    Array.from({length:49},(_,i)=>({x:h+i/4,y:k+a*Math.sqrt(i/4)}));
}
