/**
 * Database seed.
 *
 * Creates the examination taxonomy, demonstration paper records covering every
 * rights state, an approved retrieval corpus, offline packs and one demo
 * student account.
 *
 * Every paper created here is explicitly flagged `isDemoContent: true` and
 * titled as demonstration material. Nothing in this file reproduces or claims to
 * reproduce a real examination paper (Content Rights Policy; build instruction
 * section 26).
 *
 *   npm run db:seed
 */
import { PrismaClient, type ExamType } from '@prisma/client';
import { createHash } from 'node:crypto';
import { hashPassword } from '../lib/auth/password';
import { buildSearchText } from '../lib/papers/service';
import { DEMO_NOTICE, EXAMS, MATERIALS, PACKS, PAPERS, SUBJECTS } from './seed-data';

const prisma = new PrismaClient();

const DEMO_STUDENT_EMAIL = 'student@example.com';
const DEMO_STUDENT_PASSWORD = 'StudyHard2026!';
const DEMO_TEACHER_EMAIL = 'teacher@example.com';
const DEMO_TEACHER_PASSWORD = 'TeachWell2026!';

function paperTitle(params: {
  examName: string;
  subjectName: string;
  year: number;
  paperNumber: string;
  type: string;
}): string {
  const readableType = params.type
    .toLowerCase()
    .split('_')
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1))
    .join(' ');
  return `[DEMO] ${params.examName} ${params.subjectName} ${params.year} — Paper ${params.paperNumber} (${readableType})`;
}

async function reset() {
  // Order matters: children before parents.
  await prisma.$transaction([
    // Phase 2 first: mock examinations reference Subject and the authoring
    // teacher with onDelete: Restrict, so they must go before either.
    prisma.integrityEvent.deleteMany(),
    prisma.examAnswer.deleteMany(),
    prisma.examAttempt.deleteMany(),
    prisma.examAssignment.deleteMany(),
    prisma.mockExamQuestion.deleteMany(),
    prisma.mockExam.deleteMany(),
    prisma.classEnrolment.deleteMany(),
    prisma.class.deleteMany(),
    prisma.schoolMembership.deleteMany(),
    prisma.school.deleteMany(),

    prisma.quizAnswer.deleteMany(),
    prisma.quizAttempt.deleteMany(),
    prisma.practiceQuestion.deleteMany(),
    prisma.practiceSet.deleteMany(),
    prisma.aIMessage.deleteMany(),
    prisma.aIConversation.deleteMany(),
    prisma.aIUsage.deleteMany(),
    prisma.studyGuide.deleteMany(),
    prisma.bookmark.deleteMany(),
    prisma.learningActivity.deleteMany(),
    prisma.syncEvent.deleteMany(),
    prisma.offlinePackInstall.deleteMany(),
    prisma.offlinePackItem.deleteMany(),
    prisma.offlinePack.deleteMany(),
    prisma.contentChunk.deleteMany(),
    prisma.question.deleteMany(),
    prisma.contentVerification.deleteMany(),
    prisma.contentRights.deleteMany(),
    prisma.paperAsset.deleteMany(),
    prisma.paper.deleteMany(),
    prisma.examSubject.deleteMany(),
    prisma.topic.deleteMany(),
    prisma.subject.deleteMany(),
    prisma.exam.deleteMany(),
    prisma.session.deleteMany(),
    prisma.passwordResetToken.deleteMany(),
    prisma.emailVerificationToken.deleteMany(),
    prisma.auditEvent.deleteMany(),
    prisma.user.deleteMany(),
  ]);
}

async function main() {
  process.stdout.write('Seeding PastPaper Salone development data...\n');
  await reset();

  // --- Exams ----------------------------------------------------------------
  const examByType = new Map<ExamType, { id: string; name: string; level: string }>();
  for (const exam of EXAMS) {
    const created = await prisma.exam.create({
      data: {
        slug: exam.slug,
        name: exam.name,
        examType: exam.examType,
        level: exam.level,
        description: exam.description,
        sortOrder: exam.sortOrder,
        status: 'PUBLISHED',
      },
      select: { id: true, name: true, level: true },
    });
    examByType.set(exam.examType, created);
  }
  process.stdout.write(`  ${EXAMS.length} examinations\n`);

  // --- Subjects, topics and exam/subject links -------------------------------
  const subjectBySlug = new Map<string, { id: string; name: string; code: string }>();
  const topicIdByKey = new Map<string, string>();

  for (const subject of SUBJECTS) {
    const created = await prisma.subject.create({
      data: {
        slug: subject.slug,
        code: subject.code,
        name: subject.name,
        level: subject.level,
      },
      select: { id: true, name: true, code: true },
    });
    subjectBySlug.set(subject.slug, created);

    for (const [index, topic] of subject.topics.entries()) {
      const createdTopic = await prisma.topic.create({
        data: {
          slug: topic.slug,
          subjectId: created.id,
          name: topic.name,
          description: topic.description,
          sortOrder: index,
        },
        select: { id: true },
      });
      topicIdByKey.set(`${subject.slug}:${topic.slug}`, createdTopic.id);
    }

    for (const [index, examType] of subject.exams.entries()) {
      const exam = examByType.get(examType);
      if (!exam) continue;
      await prisma.examSubject.create({
        data: { examId: exam.id, subjectId: created.id, sortOrder: index },
      });
    }
  }

  const topicCount = SUBJECTS.reduce((sum, subject) => sum + subject.topics.length, 0);
  process.stdout.write(`  ${SUBJECTS.length} subjects, ${topicCount} topics\n`);

  // --- Papers, assets, rights and verification -------------------------------
  const paperIdByKey = new Map<string, string>();

  for (const paper of PAPERS) {
    const exam = examByType.get(paper.examType);
    const subject = subjectBySlug.get(paper.subjectSlug);
    if (!exam || !subject) continue;

    const seedSubject = SUBJECTS.find((entry) => entry.slug === paper.subjectSlug);
    const title = paperTitle({
      examName: exam.name,
      subjectName: subject.name,
      year: paper.year,
      paperNumber: paper.paperNumber,
      type: paper.type,
    });

    const created = await prisma.paper.create({
      data: {
        examId: exam.id,
        subjectId: subject.id,
        year: paper.year,
        paperNumber: paper.paperNumber,
        type: paper.type,
        title,
        description: DEMO_NOTICE,
        publicationStatus: paper.publicationStatus,
        verificationStatus: paper.verificationStatus,
        rightsStatus: paper.rightsStatus,
        distributionMode: paper.distributionMode,
        isDemoContent: true,
        searchText: buildSearchText({
          examName: exam.name,
          examType: paper.examType,
          subjectName: subject.name,
          subjectCode: subject.code,
          year: paper.year,
          paperNumber: paper.paperNumber,
          type: paper.type,
          title,
          topics: seedSubject?.topics.map((topic) => topic.name) ?? [],
        }),
      },
      select: { id: true },
    });

    paperIdByKey.set(
      `${paper.examType}:${paper.subjectSlug}:${paper.year}:${paper.paperNumber}`,
      created.id,
    );

    // Placeholder asset row. There is no real file behind it, which the viewer
    // reports honestly rather than rendering a broken embed.
    if (paper.hasAsset) {
      await prisma.paperAsset.create({
        data: {
          paperId: created.id,
          storageKey: `papers/demo/${created.id}`,
          mimeType: 'application/pdf',
          sizeBytes: 480_000,
          pageCount: 12,
          checksum: createHash('sha256').update(created.id).digest('hex'),
          isPrimary: true,
        },
      });
    }

    await prisma.contentRights.create({
      data: {
        paperId: created.id,
        source: paper.source,
        sourceReference: 'Synthetic demonstration record — no external source',
        acquisitionMethod: paper.acquisitionMethod,
        permissionStatus: paper.rightsStatus,
        distributionMode: paper.distributionMode,
        restrictions: paper.restrictions ?? null,
        evidenceNote: 'Seeded demonstration data. Not evidence of any real permission.',
        recordedBy: 'seed',
        isCurrent: true,
      },
    });

    await prisma.contentVerification.create({
      data: {
        paperId: created.id,
        status: paper.verificationStatus,
        notes: 'Seeded demonstration record.',
        verifiedBy: 'seed',
        isCurrent: true,
      },
    });
  }
  process.stdout.write(`  ${PAPERS.length} demonstration paper records\n`);

  // --- Retrieval corpus ------------------------------------------------------
  for (const [index, material] of MATERIALS.entries()) {
    const subject = subjectBySlug.get(material.subjectSlug);
    const topicId = topicIdByKey.get(`${material.subjectSlug}:${material.topicSlug}`);
    if (!subject) continue;

    await prisma.contentChunk.create({
      data: {
        sourceType: 'APPROVED_MATERIAL',
        sourceId: material.sourceId,
        topicId: topicId ?? null,
        examType: material.examType,
        subjectCode: subject.code,
        title: material.title,
        content: material.content,
        position: index,
        version: 1,
        // Written for this project, so it is both verified and ours to use.
        verificationStatus: 'VERIFIED',
        rightsStatus: 'AUTHORIZED',
      },
    });
  }
  process.stdout.write(`  ${MATERIALS.length} approved retrieval documents\n`);

  // --- Offline packs ---------------------------------------------------------
  for (const pack of PACKS) {
    const exam = examByType.get(pack.examType);
    const subject = pack.subjectSlug ? subjectBySlug.get(pack.subjectSlug) : undefined;
    if (!exam) continue;

    const createdPack = await prisma.offlinePack.create({
      data: {
        slug: pack.slug,
        title: pack.title,
        description: pack.description,
        examId: exam.id,
        subjectId: subject?.id ?? null,
        version: 1,
        status: 'AVAILABLE',
      },
      select: { id: true },
    });

    // Include every paper matching the pack scope. The manifest builder applies
    // the rights gate at download time, so a restricted paper here simply gets
    // dropped from the manifest rather than shipped to a device.
    const papers = await prisma.paper.findMany({
      where: {
        examId: exam.id,
        ...(subject ? { subjectId: subject.id } : {}),
        publicationStatus: 'PUBLISHED',
        verificationStatus: 'VERIFIED',
      },
      select: { id: true, title: true, distributionMode: true },
    });

    for (const paper of papers) {
      await prisma.offlinePackItem.create({
        data: {
          packId: createdPack.id,
          paperId: paper.id,
          itemType: 'PAPER_METADATA',
          label: paper.title,
          sizeBytes: 4_000,
        },
      });

      if (paper.distributionMode === 'VIEW_DOWNLOAD') {
        await prisma.offlinePackItem.create({
          data: {
            packId: createdPack.id,
            paperId: paper.id,
            itemType: 'PAPER_FILE',
            label: `${paper.title} (document)`,
            sizeBytes: 480_000,
          },
        });
      }
    }

    // Topic notes travel with the pack and are always safe to include.
    const packMaterials = MATERIALS.filter(
      (material) => !pack.subjectSlug || material.subjectSlug === pack.subjectSlug,
    );
    for (const material of packMaterials) {
      await prisma.offlinePackItem.create({
        data: {
          packId: createdPack.id,
          itemType: 'TOPIC_NOTES',
          label: material.title,
          sizeBytes: material.content.length,
        },
      });
    }
  }
  process.stdout.write(`  ${PACKS.length} offline study packs\n`);

  // --- Demo student ----------------------------------------------------------
  const passwordHash = await hashPassword(DEMO_STUDENT_PASSWORD);
  const student = await prisma.user.create({
    data: {
      email: DEMO_STUDENT_EMAIL,
      passwordHash,
      displayName: 'Demo Student',
      role: 'STUDENT',
      examFocus: 'WASSCE',
      classLevel: 'SS2',
    },
    select: { id: true },
  });

  // --- A little answer history, so the diagnosis has something to work with ---
  // Three Mathematics topics with different records: one weak, one improving
  // from weak, one secure. Without this the dashboard's "what to study next"
  // section is empty on a fresh install and the feature looks unbuilt.
  const diagnosisSeed: Array<{ topicKey: string; results: boolean[] }> = [
    { topicKey: 'mathematics:algebra', results: [false, false, false, true, false, false] },
    { topicKey: 'mathematics:statistics', results: [false, false, false, false, true, true, true, false] },
    { topicKey: 'mathematics:geometry', results: [true, true, true, false, true, true] },
  ];

  const mathematics = subjectBySlug.get('mathematics');

  if (mathematics) {
    const practiceSet = await prisma.practiceSet.create({
      data: {
        userId: student.id,
        subjectId: mathematics.id,
        examId: examByType.get('WASSCE')?.id ?? null,
        title: '[DEMO] Mathematics revision mix',
        difficulty: 'INTERMEDIATE',
        status: 'READY',
        sourceType: 'AI',
        questions: {
          create: diagnosisSeed.flatMap((entry, entryIndex) =>
            entry.results.map((_, index) => ({
              position: entryIndex * 10 + index + 1,
              topicId: topicIdByKey.get(entry.topicKey) ?? null,
              prompt: `[DEMO] ${entry.topicKey.split(':')[1]} practice question ${index + 1}`,
              options: [
                { key: 'A', text: 'First option' },
                { key: 'B', text: 'Second option' },
                { key: 'C', text: 'Third option' },
                { key: 'D', text: 'Fourth option' },
              ],
              correctOption: 'A',
              explanation: 'Demonstration explanation for seeded practice data.',
              difficulty: 'INTERMEDIATE',
            })),
          ),
        },
      },
      select: {
        id: true,
        questions: { orderBy: { position: 'asc' }, select: { id: true } },
      },
    });

    const outcomes = diagnosisSeed.flatMap((entry) => entry.results);

    const attempt = await prisma.quizAttempt.create({
      data: {
        userId: student.id,
        practiceSetId: practiceSet.id,
        totalQuestions: outcomes.length,
        status: 'SUBMITTED',
        correctCount: outcomes.filter(Boolean).length,
        score: Math.round((outcomes.filter(Boolean).length / outcomes.length) * 100),
        submittedAt: new Date(),
      },
      select: { id: true },
    });

    await prisma.quizAnswer.createMany({
      data: practiceSet.questions.map((question, index) => ({
        attemptId: attempt.id,
        practiceQuestionId: question.id,
        selectedOption: outcomes[index] ? 'A' : 'B',
        isCorrect: outcomes[index] ?? false,
        // Spread over time so the improvement trend is computable.
        answeredAt: new Date(Date.now() - (outcomes.length - index) * 3_600_000),
      })),
    });

    process.stdout.write('  1 answered practice set across 3 topics (drives the diagnosis)\n');
  }

  // A couple of bookmarks and one activity row so "My Learning" is not empty on
  // first run.
  const bookmarkablePaper = await prisma.paper.findFirst({
    where: { publicationStatus: 'PUBLISHED', verificationStatus: 'VERIFIED', distributionMode: 'VIEW_DOWNLOAD' },
    select: { id: true, title: true, subjectId: true },
  });

  if (bookmarkablePaper) {
    await prisma.bookmark.create({
      data: {
        userId: student.id,
        resourceType: 'PAPER',
        resourceId: bookmarkablePaper.id,
      },
    });
    await prisma.learningActivity.create({
      data: {
        userId: student.id,
        activityType: 'PAPER_VIEWED',
        label: `Opened ${bookmarkablePaper.title}`,
        resourceType: 'PAPER',
        resourceId: bookmarkablePaper.id,
        subjectId: bookmarkablePaper.subjectId,
      },
    });
  }

  // --- Phase 2: a school, a class and a mock examination ----------------------
  // Enough for the teacher and student sides to be exercised end to end without
  // anyone having to build a paper by hand first.
  const teacher = await prisma.user.create({
    data: {
      email: DEMO_TEACHER_EMAIL,
      passwordHash: await hashPassword(DEMO_TEACHER_PASSWORD),
      displayName: 'Demo Teacher',
      role: 'TEACHER',
    },
    select: { id: true },
  });

  const school = await prisma.school.create({
    data: { name: 'Freetown Model Secondary School', code: 'FMSS-01', district: 'Western Area' },
    select: { id: true },
  });

  const membership = await prisma.schoolMembership.create({
    data: { schoolId: school.id, userId: teacher.id, role: 'SCHOOL_ADMIN' },
    select: { id: true },
  });

  const teachingClass = await prisma.class.create({
    data: { schoolId: school.id, name: 'SSS 3 Science', year: 12, teacherId: membership.id },
    select: { id: true },
  });

  await prisma.classEnrolment.create({
    data: { classId: teachingClass.id, userId: student.id },
  });

  const biology = subjectBySlug.get('biology');

  if (biology) {
    const mockExam = await prisma.mockExam.create({
      data: {
        schoolId: school.id,
        createdById: teacher.id,
        subjectId: biology.id,
        examId: examByType.get('WASSCE')?.id ?? null,
        title: '[DEMO] End of term Biology mock',
        instructions:
          'Answer every question. Objective questions are marked as soon as you hand in; the written question is marked by your teacher.',
        durationMinutes: 45,
        status: 'OPEN',
        accessCode: 'BIOMOCK1',
      },
      select: { id: true },
    });

    const questions = [
      {
        prompt: 'Which organelle is the site of aerobic respiration in a cell?',
        options: [
          { key: 'A', text: 'Ribosome' },
          { key: 'B', text: 'Mitochondrion' },
          { key: 'C', text: 'Golgi apparatus' },
          { key: 'D', text: 'Nucleus' },
        ],
        correctOption: 'B',
      },
      {
        prompt: 'Which of these is NOT a product of photosynthesis?',
        options: [
          { key: 'A', text: 'Glucose' },
          { key: 'B', text: 'Oxygen' },
          { key: 'C', text: 'Carbon dioxide' },
          { key: 'D', text: 'Water' },
        ],
        correctOption: 'C',
      },
      {
        prompt: 'The transport of water up the xylem is driven mainly by which process?',
        options: [
          { key: 'A', text: 'Transpiration pull' },
          { key: 'B', text: 'Active transport' },
          { key: 'C', text: 'Translocation' },
          { key: 'D', text: 'Digestion' },
        ],
        correctOption: 'A',
        topicSlug: 'cell-biology',
      },
      {
        prompt: 'In a food chain, organisms that break down dead matter are called what?',
        options: [
          { key: 'A', text: 'Producers' },
          { key: 'B', text: 'Herbivores' },
          { key: 'C', text: 'Decomposers' },
          { key: 'D', text: 'Carnivores' },
        ],
        correctOption: 'C',
        topicSlug: 'ecology',
      },
    ];

    for (const [index, question] of questions.entries()) {
      await prisma.mockExamQuestion.create({
        data: {
          mockExamId: mockExam.id,
          position: index + 1,
          type: 'OBJECTIVE',
          prompt: question.prompt,
          options: question.options,
          correctOption: question.correctOption,
          topicId: topicIdByKey.get(`biology:${question.topicSlug}`) ?? null,
          marks: 2,
        },
      });
    }

    await prisma.mockExamQuestion.create({
      data: {
        mockExamId: mockExam.id,
        position: questions.length + 1,
        type: 'SHORT_ANSWER',
        prompt:
          'Explain how the structure of a red blood cell suits its function. Give two points.',
        marks: 4,
      },
    });

    await prisma.examAssignment.create({
      data: { mockExamId: mockExam.id, classId: teachingClass.id },
    });

    process.stdout.write('  1 school, 1 class, 1 open mock examination (5 questions)\n');
  }

  process.stdout.write('\nSeed complete.\n');
  process.stdout.write(`  Demo student: ${DEMO_STUDENT_EMAIL} / ${DEMO_STUDENT_PASSWORD}\n`);
  process.stdout.write(`  Demo teacher: ${DEMO_TEACHER_EMAIL} / ${DEMO_TEACHER_PASSWORD}\n`);
  process.stdout.write('  All paper records are demonstration data, not real examination papers.\n');
}

main()
  .catch((error: unknown) => {
    process.stderr.write(`Seed failed: ${String(error)}\n`);
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
