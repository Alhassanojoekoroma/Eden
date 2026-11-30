import { privacyVersion } from "@/lesson/contracts";
import { database } from "./db";

export async function publicBuddyPreferences(id: string | null) {
  if (!id) return undefined;
  const prefs = await database().learnerProfile.findFirst({
    where: { userId: id, consentVersion: privacyVersion },
    select: { buddyMode: true, updatedAt: true, audioEnabled: true, voiceName: true, voiceSpeed: true, reducedMotion: true },
  });
  if (!prefs) return undefined;
  const { updatedAt, ...settings } = prefs;
  return { preferenceOwner: id, prefs: { ...settings, buddyUpdatedAt: updatedAt.toISOString() } };
}
