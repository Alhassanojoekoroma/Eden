import { database } from "./db";
import { AppError } from "./errors";
export async function hasRestrictedAssessment(id:string) {
  const db=database();
  const [mock,exam]=await Promise.all([
    db.mockExam.findFirst({where:{userId:id,submittedAt:null,deadline:{gt:new Date()}},select:{id:true}}),
    db.attempt.findFirst({where:{userId:id,mode:"EXAM",completedAt:null},select:{id:true}})
  ]);
  return Boolean(mock||exam);
}
export async function requireStudyHelp(id:string, buddyMode:string) {
  if(buddyMode==="OFF" || await hasRestrictedAssessment(id))throw new AppError("TUTOR_DISABLED",403,"Study assistance is paused.");
}
