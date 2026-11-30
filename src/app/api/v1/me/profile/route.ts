import { privacyVersion, profileSchema } from "@/lesson/contracts";
import { database } from "@/server/db";
import { profileFor, saveProfile } from "@/server/catalogue";
import { requireUser } from "@/server/session";
import { body, endpoint } from "@/server/http";
export const GET = endpoint(async () => profileFor(await requireUser()));
export const PUT = endpoint(async (req) =>
  saveProfile(await requireUser(), await body(req, profileSchema)),
);
export const DELETE = endpoint(async () => {
  const userId = await requireUser();
  await database().$transaction([
    database().consentRecord.create({
      data: { userId, version: privacyVersion, granted: false },
    }),
    database().learnerProfile.deleteMany({ where: { userId } }),
    database().session.deleteMany({ where: { userId } }),
  ]);
  return { revoked: true };
});
