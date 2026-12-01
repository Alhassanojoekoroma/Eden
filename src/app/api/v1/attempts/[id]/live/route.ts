import { z } from "zod";
import { body, endpoint } from "@/server/http";
import { requireUser } from "@/server/session";
import { readAttempt, budget } from "@/server/attempts";
import { database } from "@/server/db";
import { requireConsent } from "@/server/catalogue";
import { liveVoiceAllowed } from "@/server/live-voice";
import { AppError } from "@/server/errors";
import { sceneTargets } from "@/lesson/scene";

export async function POST(req:Request,{params}:{params:Promise<{id:string}>}){
  return endpoint(async()=>{
    const user=await requireUser();
    const {id}=await params;
    await body(req,z.strictObject({adultReviewConsent:z.literal(true)}));
    const profile=await requireConsent(user);
    if(!await liveVoiceAllowed(user) || profile.buddyMode!=="GUIDED" || !profile.audioEnabled)
      throw new AppError("LIVE_UNAVAILABLE",403,"Live calls require an enabled local adult review account with Guided audio.");
    const attempt=await readAttempt(user,id,true);
    if(attempt.state.completed || attempt.state.mode==="EXAM" || attempt.state.stepPassed)
      throw new AppError("LIVE_UNAVAILABLE",403,"Open an active practice question first.");
    const lesson=attempt.formative?.course?.steps[attempt.state.stepIndex??0]?.lesson??attempt.lesson;
    // Signed URLs are short-lived credentials. Keep a tight independent call-start budget.
    if(!await budget(database(),"live/user/"+user,3,86400000) || !await budget(database(),"live/global",12,86400000))
      throw new AppError("LIVE_LIMIT",429,"Today's live call allowance is used.");
    const url=new URL("https://api.elevenlabs.io/v1/convai/conversation/get-signed-url");
    url.searchParams.set("agent_id",process.env.ELEVENLABS_AGENT_ID!);
    const response=await fetch(url,{headers:{"xi-api-key":process.env.ELEVENLABS_API_KEY!},redirect:"error",cache:"no-store",signal:AbortSignal.any([req.signal,AbortSignal.timeout(10000)])});
    if(!response.ok)throw new AppError("LIVE_PROVIDER",503,"ElevenLabs could not authorize the call. Check the agent and API key permissions.");
    const {signed_url}=z.object({signed_url:z.string().max(4096)}).parse(await response.json());
    const signed=new URL(signed_url);
    if(signed.protocol!=="wss:" || signed.hostname!=="api.elevenlabs.io" || signed.pathname!=="/v1/convai/conversation")
      throw new AppError("LIVE_PROVIDER",503,"Invalid provider connection.");
    return {signedUrl:signed_url, lessonTitle:lesson.title, lessonPrompt:lesson.prompt,
      targets:sceneTargets(lesson,"").map(({id,label})=>({id,label})),maxSeconds:300};
  })(req);
}
