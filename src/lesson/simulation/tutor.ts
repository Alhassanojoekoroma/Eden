import type { EngineType, TutorRequest, TutorResponse } from "./contracts";
import { evaluateSimulation } from "./index";
const guides: Record<EngineType,{question:string;label:string;principle:string;drill:string;options:string[]}> = {
  pulley:{question:"How does sharing the load among the supporting ropes change the effort required?",label:"Supporting ropes",principle:"The ropes share the load. Dividing the load by the velocity ratio gives ideal effort; inefficiency increases it.",drill:"If two ropes share an equal load, how many shares are there?",options:["One","Two","Four"]},
  hydraulic_jack:{question:"How does the ratio of the piston areas affect the output force?",label:"Piston areas",principle:"Pressure is transmitted through the fluid. The larger piston produces more force, while moving a proportionally shorter distance.",drill:"When pressure is constant, does a larger piston produce more or less force?",options:["Less","More","Neither"]},
  lever_moments:{question:"Which distance from the pivot must be multiplied by each force?",label:"Pivot and moments",principle:"The turning effect is force multiplied by perpendicular distance from the pivot. Balanced levers have equal opposing moments.",drill:"What quantity combines force and distance from a pivot?",options:["Temperature","Moment","Speed"]},
  ohms_circuit:{question:"Are the resistors in a single path or separate branches? Which resistance rule fits?",label:"Circuit topology",principle:"Series resistances add, while parallel branches add reciprocal resistances. Ohm's law then relates equivalent resistance, voltage and current.",drill:"In a series circuit, do resistances add or divide?",options:["Divide","Add","Neither"]},
  algebra_area:{question:"Which two rectangular tiles contribute to the coefficient of z?",label:"Area tiles",principle:"Distributing both factors gives four products. Combining the two linear terms produces the middle coefficient.",drill:"What is the area of a rectangle with sides x and 3?",options:["x + 3","3x","x²"]},
  coordinate_graph:{question:"Which handles control horizontal position, vertical position and size?",label:"Graph handles",principle:"A horizontal or vertical translation changes the centre or starting point. The remaining parameter changes radius or vertical scale.",drill:"Which coordinate controls horizontal position?",options:["y","x","Neither"]},
  token_slot:{question:"Which quantity comes first according to the wording of the question?",label:"Token slots",principle:"The order follows the relationships in the question. Check each token against the role it represents.",drill:"Which unit measures mass?",options:["Newton","Kilogram","Second"]},
};
export function respondAsTutor(request: TutorRequest): TutorResponse {
  const s=request.simulationState, evaluated=evaluateSimulation(s), guide=guides[s.engineType];
  const base: TutorResponse={isCorrect:evaluated.correct,speechText:guide.question,mood:"pointing",pointDir:180,lookTarget:{x:-60,y:10},canvasHighlight:{targetId:"focus-region",hintLabel:guide.label,testPoints:[]},remediationDrill:null,actionSuggestions:[]};
  if(request.mode==="why") return {...base,speechText:evaluated.correct?guide.principle:"Try solving the question first, then we can explain the principle.",mood:"speaking",canvasHighlight:null};
  if(request.mode==="homework_review") return {...base,isCorrect:false,speechText:"Photo review is not configured. Describe one step of your working for guided help.",mood:"encouraging",canvasHighlight:null,actionSuggestions:["Review concept","Work on a problem I missed"]};
  if(evaluated.correct) return {...base,speechText:"Well done! Your result satisfies the question.",mood:"celebrating",canvasHighlight:null,actionSuggestions:["Why?"]};
  if(request.mode==="remediate"||s.attemptCount>=2||/too hard/i.test(request.userMessage??"")) return {...base,speechText:"Try this smaller step, then return to your original question.",mood:"encouraging",remediationDrill:{id:s.engineType,prompt:guide.drill,options:guide.options}};
  return base;
}
export function checkRemediation(engine: EngineType, answer: string) { return guides[engine].options[1]===answer; }
