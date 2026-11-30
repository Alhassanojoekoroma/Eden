import { config } from "dotenv";
import { database } from "../src/server/db";
config({ path: [".env.local", ".env"], quiet: true });
const db = database();
try {
  const since = new Date(Date.now() - 86400000);
  const day = Math.floor(Date.now() / 86400000);
  const [content, started, completed, hints, usage] = await Promise.all([
    db.lessonVersion.groupBy({ by: ["status"], _count: true }),
    db.attempt.count({ where: { startedAt: { gte: since } } }),
    db.attempt.count({ where: { completedAt: { gte: since } } }),
    db.tutorSession.aggregate({ _sum: { turns: true } }),
    db.usageBucket.findUnique({
      where: { key: "model/global/" + day },
      select: { count: true },
    }),
  ]);
  console.table({
    startedLast24h: started,
    completedLast24h: completed,
    allTutorTurns: hints._sum.turns ?? 0,
    modelRequestsToday: usage?.count ?? 0,
    dailyModelLimit: 200,
  });
  console.table(content.map((c) => ({ status: c.status, versions: c._count })));
} finally {
  await db.$disconnect();
}
