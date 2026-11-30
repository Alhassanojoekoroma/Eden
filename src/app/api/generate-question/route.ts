import { body, endpoint } from "@/server/http";
import { requireUser } from "@/server/session";
import { requireConsent } from "@/server/catalogue";
import { budget } from "@/server/attempts";
import { database } from "@/server/db";
import { AppError } from "@/server/errors";
import { generateQuestionSchema } from "@/lesson/simulation/contracts";
import { issueSimulation } from "@/server/simulation-questions";

export const POST=endpoint(async(req)=>{
  const user=await requireUser(), profile=await requireConsent(user);
  const input=await body(req,generateQuestionSchema);
  if(profile.trackCode!==input.examLevel) throw new AppError("INVALID_TRACK",422,"Use your enrolled exam track.");
  if(!(await database().$transaction(tx=>budget(tx,"simulation-generate/"+user,40,60000)))) throw new AppError("RATE_LIMIT",429,"Try again in a moment.");
  return issueSimulation(user,input);
});
