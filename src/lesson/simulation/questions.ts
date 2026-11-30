import { type GenerateQuestionRequest, type SimulationParameters, type SimulationState } from "./contracts";
import { deriveTargetState } from "./index";

export function generateQuestion(request: GenerateQuestionRequest, random = Math.random): SimulationState {
  const int=(min:number,max:number)=>min+Math.floor(random()*(max-min+1));
  const engine=request.engineType;
  let parameters: SimulationParameters, promptText:string, studentState:SimulationState["studentState"]={};
  switch(engine) {
    case "pulley": { const m=int(2,8)*10,vr=int(2,5); parameters={loadMassKg:m,gravity:10,velocityRatio:vr,efficiency:1}; promptText="At Queen Elizabeth II Quay, a pulley lifts a "+m+" kg load with "+vr+" supporting ropes. Adjust the effort to balance the load (g = 10 m/s²)."; studentState={effortForceN:0,ropeDisplacementM:0}; break; }
    case "hydraulic_jack": { const a=int(2,6),ratio=int(3,8),load=int(4,10)*100; parameters={smallPistonAreaCm2:a,largePistonAreaCm2:a*ratio,loadForceN:load}; promptText="A Freetown mechanic lifts a "+load+" N axle using a hydraulic jack with piston areas "+a+" and "+a*ratio+" cm². Supply enough pump force to lift it."; studentState={pumpForceN:0,smallDisplacementM:0}; break; }
    case "lever_moments": { const f=int(2,9)*10,d=int(1,4),e=int(1,4); parameters={pivotPosition:0,loadForceN:f,loadDistanceM:d,effortDistanceM:e}; promptText="A market scale in Bo has a "+f+" N load "+d+" m from its pivot. Balance it with effort applied "+e+" m on the other side."; studentState={effortForceN:0,effortDistanceM:e}; break; }
    case "ohms_circuit": { const v=int(2,6)*2,rs=[int(2,6),int(2,6)],topology=int(0,1)?"series":"parallel"; parameters={supplyVoltageV:v,resistorsOhms:rs,topology}; promptText="A solar circuit in Kenema has a "+v+" V battery and "+rs.join(" Ω and ")+" Ω resistors in "+topology+". Find the equivalent resistance."; studentState={targetResistanceOhms:0}; break; }
    case "algebra_area": { const a=int(1,6),b=int(1,6); parameters={a,b}; promptText="A rectangular garden measures (z + "+a+") by (z + "+b+"). Complete the area expression z² + bz + c by adjusting the two coefficients."; studentState={linearCoefficient:0,constant:0}; break; }
    case "coordinate_graph": { const h=int(-3,3),k=int(-3,3),radius=int(1,4); parameters={shape:"circle",h,k,r:radius,a:1}; promptText="On the coordinate plane, move the circle to centre ("+h+", "+k+") with radius "+radius+"."; studentState={h:0,k:0,r:1}; break; }
    case "token_slot": parameters={expectedTokens:"mass,gravity,force"}; promptText="Arrange the tokens: the quantity in kilograms, then the acceleration due to gravity, then their product."; studentState={tokens:""}; break;
  }
  return {questionId:crypto.randomUUID(),examLevel:request.examLevel,subject:request.subject,engineType:engine,promptText,parameters,targetState:deriveTargetState(engine,parameters),studentState,attemptCount:0,lastAction:"start"};
}
