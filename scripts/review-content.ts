import { config } from "dotenv";
import { parseArgs } from "node:util";
import { database } from "../src/server/db";
config({ path: [".env.local", ".env"], quiet: true });
const { values } = parseArgs({
  options: {
    version: { type: "string" },
    reviewer: { type: "string" },
    decision: { type: "string" },
    note: { type: "string" },
  },
});
const { version, reviewer, decision, note } = values;
if (
  !version ||
  !reviewer?.trim() ||
  !["publish", "withdraw"].includes(decision || "") ||
  !note?.trim()
)
  throw Error(
    "Supply --version, --reviewer, --decision publish|withdraw and --note with the human review record.",
  );
await import("./" + "check-local-db.mjs");
const db = database();
try {
  await db.$transaction(async (tx) => {
    const rows = await tx.$queryRaw<
      { id: string }[]
    >`SELECT id FROM "LessonVersion" WHERE id=${version} FOR UPDATE`;
    if (!rows.length) throw Error("Unknown version");
    await tx.contentReview.create({
      data: {
        lessonVersionId: version,
        reviewer,
        note,
        approved: decision === "publish",
      },
    });
    await tx.lessonVersion.update({
      where: { id: version },
      data: { status: decision === "publish" ? "APPROVED" : "RETIRED" },
    });
    await tx.auditLog.create({
      data: {
        resourceId: version,
        action:
          decision === "publish" ? "CONTENT_PUBLISHED" : "CONTENT_WITHDRAWN",
      },
    });
  });
  console.log("Recorded review decision for", version);
} finally {
  await db.$disconnect();
}
