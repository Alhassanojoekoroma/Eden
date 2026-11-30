import { createHmac, timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { generateQuestionSchema, simulationStateSchema, type SimulationState } from "@/lesson/simulation/contracts";
import { deriveTargetState } from "@/lesson/simulation";
import { generateQuestion } from "@/lesson/simulation/questions";
import { AppError } from "./errors";

const signedSchema = z.strictObject({
  owner: z.string(), expires: z.number(),
  question: simulationStateSchema.omit({targetState:true,studentState:true,attemptCount:true,lastAction:true,questionToken:true}),
});
function sign(value:string) {
  if(!process.env.AUTH_SECRET) throw new AppError("SERVICE_UNAVAILABLE",503,"Question signing is unavailable.");
  return createHmac("sha256",process.env.AUTH_SECRET).update("eden-simulation-v1/"+value).digest("base64url");
}
export function issueSimulation(owner:string, raw:unknown) {
  const request=generateQuestionSchema.parse(raw), s=generateQuestion(request);
  const question=signedSchema.shape.question.parse({
    questionId:s.questionId, examLevel:s.examLevel, subject:s.subject, engineType:s.engineType, promptText:s.promptText, parameters:s.parameters,
  });
  const encoded=Buffer.from(JSON.stringify({owner,expires:Date.now()+3600000,question})).toString("base64url");
  return {...s,questionToken:encoded+"."+sign(encoded)};
}
export function verifySimulation(owner:string, state:SimulationState):SimulationState {
  const [encoded,signature,extra]=state.questionToken?.split(".")??[];
  const invalid=()=>new AppError("INVALID_QUESTION",422,"Start a new interactive question.");
  if(!encoded||!signature||extra!==undefined) throw invalid();
  const expected=Buffer.from(sign(encoded)), supplied=Buffer.from(signature);
  if(expected.length!==supplied.length||!timingSafeEqual(expected,supplied)) throw invalid();
  let data;
  try {data=signedSchema.parse(JSON.parse(Buffer.from(encoded,"base64url").toString()));} catch {throw invalid();}
  if(data.owner!==owner||data.expires<=Date.now()||data.question.questionId!==state.questionId) throw invalid();
  return {...state,...data.question,targetState:deriveTargetState(data.question.engineType,data.question.parameters)};
}
