import { localReview, eligibleReviewer } from "./mail";
import { database } from "./db";

export function liveVoiceConfigured() {
  return process.env.EDEN_LIVE_MODE === "elevenlabs" && !!process.env.ELEVENLABS_API_KEY &&
    /^[a-zA-Z0-9_-]{1,100}$/.test(process.env.ELEVENLABS_AGENT_ID || "");
}
export async function liveVoiceAllowed(userId: string) {
  if (!localReview() || !liveVoiceConfigured()) return false;
  const user = await database().user.findUnique({where:{id:userId},select:{email:true}});
  return !!user?.email && eligibleReviewer(user.email);
}
