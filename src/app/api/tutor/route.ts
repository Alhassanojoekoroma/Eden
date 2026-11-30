import { body, endpoint } from "@/server/http";
import { requireUser } from "@/server/session";
import { requireConsent } from "@/server/catalogue";
import { budget } from "@/server/attempts";
import { database } from "@/server/db";
import { AppError } from "@/server/errors";
import { tutorRequestSchema } from "@/lesson/simulation/contracts";
import { verifySimulation } from "@/server/simulation-questions";
import { respondAsTutor } from "@/lesson/simulation/tutor";
import { reviewPhoto } from "@/server/photo-review";

export const POST=endpoint(async(req)=>{
  const user=await requireUser(), profile=await requireConsent(user);
  const input=await body(req,tutorRequestSchema,1500000);
  const simulationState=verifySimulation(user,input.simulationState);
  if(profile.trackCode!==simulationState.examLevel) throw new AppError("INVALID_TRACK",422,"Use your enrolled exam track.");
  if(!(await database().$transaction(tx=>budget(tx,"simulation-tutor/"+user,60,60000)))) throw new AppError("RATE_LIMIT",429,"Try again in a moment.");

  if(profile.buddyMode==="OFF"&&input.mode!=="check") throw new AppError("TUTOR_DISABLED",403,"Enable Buddy to ask for guidance.");
  if(input.mode==="homework_review"){
    if(!input.photoConsent||!input.imageBase64)throw new AppError("PHOTO_CONSENT_REQUIRED",422,"Choose a photo and consent to send it for review.");
    if(!(await database().$transaction(tx=>budget(tx,"simulation-photo/"+user,4,86400000))))throw new AppError("RATE_LIMIT",429,"Photo review limit reached for today.");
    return reviewPhoto(input.imageBase64,req.signal);
  }
  const result=respondAsTutor({...input,simulationState});
  if(profile.buddyMode==="OFF"||(profile.buddyMode==="QUIET"&&input.mode==="check"&&!result.isCorrect)){
    return {...result,speechText:result.isCorrect?"Correct.":"Try again.",mood:"idle",canvasHighlight:null,remediationDrill:null,actionSuggestions:[]};
  }
  return result;
});
