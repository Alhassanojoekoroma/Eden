import { test } from "node:test";
import assert from "node:assert/strict";
import { database } from "../../src/server/db";
import { learningLeaders, weeklyLeaders } from "../../src/server/results-garden";
import { privacyVersion } from "../../src/lesson/contracts";
import { visibleVersions } from "../../src/server/catalogue";

test("top three use private aliases, track and rolling windows, with one credit per activity", async () => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.pathname, "/eden_test");
  const db = database();
  const ids: string[] = [];
  const end = new Date("2041-02-01T12:00:00Z");
  try {
    const versions = await db.lessonVersion.findMany({ where: { ...visibleVersions(), lesson: { topic: { trackCode: "BECE" } } }, distinct: ["lessonId"], take: 5 });
    assert.equal(versions.length, 5);
    for (const [person, ages] of [[1, 1, 1], [1, 4, 4, 4], [2, 10, 10, 10, 10], [2]].entries()) {
      const user = await db.user.create({ data: { name: "Private fixture " + person, profile: { create: {
        trackCode: "BECE", subjectCode: "mathematics", topicId: "bece-geometry", experience: "REVISING",
        consentVersion: privacyVersion, consentAt: new Date(),
      } } } });
      ids.push(user.id);
      for (const [i, age] of ages.entries()) await db.attempt.create({ data: {
        userId: user.id, lessonVersionId: versions[i].id, mode: "LEARN", completedAt: new Date(+end - age * 86_400_000), score: 1,
      } });
      await db.attempt.create({ data: { userId: user.id, lessonVersionId: versions[0].id, mode: "PRACTICE",
        completedAt: new Date(+end - ages[0] * 86_400_000), score: 1 } });
    }
    for (const [days, counts, position] of [[3, [3, 1, 1], 0], [7, [4, 3, 1], 1], [30, [5, 4, 3], 2]] as const) {
      const rows = await learningLeaders(ids[0], "BECE", days, end);
      assert.deepEqual(rows.map(row => row.activities), counts);
      assert.equal(rows[position].label, "You");
      assert.ok(rows.every(row => row.label === "You" || /^Learner [A-F0-9]{6}$/.test(row.label)));
    }
    assert.deepEqual(await learningLeaders(ids[0], "NPSE", 30, end), []);
  } finally { await db.user.deleteMany({ where: { id: { in: ids } } }); await db.$disconnect(); }
});

test("weekly leaders include all tracks, use Monday UTC, and exclude stale consent and duplicate credits", async () => {
  const url = new URL(process.env.DATABASE_URL!);
  assert.equal(url.hostname, "127.0.0.1");
  assert.equal(url.pathname, "/eden_test");
  const db = database();
  const ids: string[] = [];
  const monday = new Date("2041-02-04T00:00:00.000Z");
  assert.equal(monday.getUTCDay(), 1);
  try {
    for (const trackCode of ["BECE","WASSCE","NPSE","BECE","BECE"]) {
      const lessons = await db.lessonVersion.findMany({ where:{ ...visibleVersions(), lesson:{topic:{trackCode}} },
        select:{id:true,lesson:{select:{topic:true}}}, distinct:["lessonId"], take:3 });
      const topic = lessons[0].lesson.topic;
      const {id} = await db.user.create({data:{name:"Private test", profile:{create:{
        trackCode, subjectCode:topic.subjectCode, topicId:topic.id, experience:"REVISING",
        consentVersion:ids.length===4 ? "outdated" : privacyVersion, consentAt:new Date(),
      }}}});
      ids.push(id);
      await db.attempt.createMany({data:[-1, 0, 86400000, 86400001].map((delta,i)=>({
        userId:id, lessonVersionId:lessons[i===3?1:i].id, mode:i===3 ? "PRACTICE" : "LEARN",
        completedAt:new Date(+monday+delta),score:1,
      }))});
    }
    const rows = await weeklyLeaders(ids[0],new Date(+monday+2*86400000));
    assert.deepEqual(rows.map(row=>row.activities),[2,2,2,2]);
    assert.equal(rows.filter(row=>row.label==="You").length,1);
    assert.ok(rows.every(row=>row.days===2 && row.subjects>=1));
    assert.ok(ids.every(id=>!JSON.stringify(rows).includes(id)));
    assert.deepEqual((await weeklyLeaders(ids[0],monday)).map(row=>row.activities),[1,1,1,1]);
    assert.deepEqual(await weeklyLeaders(ids[0],new Date(+monday+7*86400000)),[]);
  } finally {
    await db.user.deleteMany({where:{id:{in:ids}}});
    await db.$disconnect();
  }
});
