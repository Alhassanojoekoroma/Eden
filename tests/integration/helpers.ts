import { PrismaClient } from '@prisma/client';
import { hashPassword } from '@/lib/auth/password';
import { buildSearchText } from '@/lib/papers/service';

/**
 * Integration-test fixtures.
 *
 * These tests run against a real PostgreSQL database so the queries,
 * constraints, cascades and unique indexes are all genuinely exercised
 * (Test Plan section 4).
 */

export const prisma = new PrismaClient();

export interface Fixtures {
  examId: string;
  subjectId: string;
  subjectSlug: string;
  topicId: string;
  topicSlug: string;
  /** PUBLISHED / VERIFIED / AUTHORIZED / VIEW_DOWNLOAD */
  openPaperId: string;
  /** PUBLISHED / VERIFIED / AUTHORIZED / VIEW_ONLY */
  viewOnlyPaperId: string;
  /** PUBLISHED / VERIFIED / UNKNOWN rights */
  restrictedPaperId: string;
  /** PUBLISHED but PENDING verification — must never be listed */
  unverifiedPaperId: string;
  /** WITHDRAWN */
  withdrawnPaperId: string;
}

export async function resetDatabase(): Promise<void> {
  // Children first. TRUNCATE ... CASCADE would be faster, but deleteMany keeps
  // the test honest about the cascade rules the schema actually declares.

  // Phase 2
  await prisma.integrityEvent.deleteMany();
  await prisma.examAnswer.deleteMany();
  await prisma.examAttempt.deleteMany();
  await prisma.examAssignment.deleteMany();
  await prisma.mockExamQuestion.deleteMany();
  await prisma.mockExam.deleteMany();
  await prisma.classEnrolment.deleteMany();
  await prisma.class.deleteMany();
  await prisma.schoolMembership.deleteMany();
  await prisma.school.deleteMany();

  await prisma.quizAnswer.deleteMany();
  await prisma.quizAttempt.deleteMany();
  await prisma.practiceQuestion.deleteMany();
  await prisma.practiceSet.deleteMany();
  await prisma.aIMessage.deleteMany();
  await prisma.aIConversation.deleteMany();
  await prisma.aIUsage.deleteMany();
  await prisma.studyGuide.deleteMany();
  await prisma.bookmark.deleteMany();
  await prisma.learningActivity.deleteMany();
  await prisma.syncEvent.deleteMany();
  await prisma.offlinePackInstall.deleteMany();
  await prisma.offlinePackItem.deleteMany();
  await prisma.offlinePack.deleteMany();
  await prisma.contentChunk.deleteMany();
  await prisma.question.deleteMany();
  await prisma.contentVerification.deleteMany();
  await prisma.contentRights.deleteMany();
  await prisma.paperAsset.deleteMany();
  await prisma.paper.deleteMany();
  await prisma.examSubject.deleteMany();
  await prisma.topic.deleteMany();
  await prisma.subject.deleteMany();
  await prisma.exam.deleteMany();
  await prisma.session.deleteMany();
  await prisma.passwordResetToken.deleteMany();
  await prisma.auditEvent.deleteMany();
  await prisma.user.deleteMany();
}

export async function seedFixtures(): Promise<Fixtures> {
  const exam = await prisma.exam.create({
    data: {
      slug: 'wassce',
      name: 'WASSCE',
      examType: 'WASSCE',
      level: 'SENIOR_SECONDARY',
      description: 'Test examination',
      status: 'PUBLISHED',
    },
  });

  const subject = await prisma.subject.create({
    data: { slug: 'biology', code: 'BIO', name: 'Biology', level: 'SENIOR_SECONDARY' },
  });

  await prisma.examSubject.create({ data: { examId: exam.id, subjectId: subject.id } });

  const topic = await prisma.topic.create({
    data: { slug: 'cell-biology', subjectId: subject.id, name: 'Cell Biology' },
  });

  const makePaper = async (params: {
    year: number;
    paperNumber: string;
    publicationStatus: 'PUBLISHED' | 'DRAFT' | 'WITHDRAWN';
    verificationStatus: 'VERIFIED' | 'PENDING';
    rightsStatus: 'AUTHORIZED' | 'UNKNOWN' | 'DENIED';
    distributionMode: 'VIEW_DOWNLOAD' | 'VIEW_ONLY' | 'NONE';
    withAsset?: boolean;
  }) => {
    const title = `WASSCE Biology ${params.year} Paper ${params.paperNumber}`;
    const paper = await prisma.paper.create({
      data: {
        examId: exam.id,
        subjectId: subject.id,
        year: params.year,
        paperNumber: params.paperNumber,
        type: 'THEORY',
        title,
        rightsBasis: 'Test fixture. Not a real examination paper.',
        publicationStatus: params.publicationStatus,
        verificationStatus: params.verificationStatus,
        rightsStatus: params.rightsStatus,
        distributionMode: params.distributionMode,
        isDemoContent: true,
        searchText: buildSearchText({
          examName: exam.name,
          examType: 'WASSCE',
          subjectName: subject.name,
          subjectCode: subject.code,
          year: params.year,
          paperNumber: params.paperNumber,
          type: 'THEORY',
          title,
          topics: ['Cell Biology'],
        }),
      },
    });

    if (params.withAsset) {
      await prisma.paperAsset.create({
        data: {
          paperId: paper.id,
          storageKey: `papers/test/${paper.id}`,
          mimeType: 'application/pdf',
          sizeBytes: 1000,
          checksum: `checksum-${paper.id}`,
        },
      });
    }

    return paper.id;
  };

  const openPaperId = await makePaper({
    year: 2023,
    paperNumber: '1',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'AUTHORIZED',
    distributionMode: 'VIEW_DOWNLOAD',
    withAsset: true,
  });

  const viewOnlyPaperId = await makePaper({
    year: 2022,
    paperNumber: '2',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'AUTHORIZED',
    distributionMode: 'VIEW_ONLY',
    withAsset: true,
  });

  const restrictedPaperId = await makePaper({
    year: 2021,
    paperNumber: '3',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'UNKNOWN',
    distributionMode: 'NONE',
  });

  const unverifiedPaperId = await makePaper({
    year: 2020,
    paperNumber: '4',
    publicationStatus: 'PUBLISHED',
    verificationStatus: 'PENDING',
    rightsStatus: 'AUTHORIZED',
    distributionMode: 'VIEW_DOWNLOAD',
  });

  const withdrawnPaperId = await makePaper({
    year: 2019,
    paperNumber: '5',
    publicationStatus: 'WITHDRAWN',
    verificationStatus: 'VERIFIED',
    rightsStatus: 'AUTHORIZED',
    distributionMode: 'VIEW_DOWNLOAD',
  });

  return {
    examId: exam.id,
    subjectId: subject.id,
    subjectSlug: subject.slug,
    topicId: topic.id,
    topicSlug: topic.slug,
    openPaperId,
    viewOnlyPaperId,
    restrictedPaperId,
    unverifiedPaperId,
    withdrawnPaperId,
  };
}

export async function createUser(email: string, displayName = 'Test Student') {
  return prisma.user.create({
    data: {
      email,
      passwordHash: await hashPassword('CorrectHorseBattery1'),
      displayName,
      role: 'STUDENT',
    },
    select: { id: true, email: true, displayName: true },
  });
}

/** Creates a ready practice set owned by `userId`, for IDOR and scoring tests. */
export async function createPracticeSet(params: {
  userId: string;
  subjectId: string;
  title?: string;
}) {
  return prisma.practiceSet.create({
    data: {
      userId: params.userId,
      subjectId: params.subjectId,
      title: params.title ?? 'Cell biology practice',
      difficulty: 'INTERMEDIATE',
      status: 'READY',
      sourceType: 'AI',
      questions: {
        create: [
          {
            position: 1,
            prompt: 'Which organelle controls the activities of the cell?',
            options: [
              { key: 'A', text: 'Nucleus' },
              { key: 'B', text: 'Ribosome' },
              { key: 'C', text: 'Vacuole' },
              { key: 'D', text: 'Cell wall' },
            ],
            correctOption: 'A',
            explanation: 'The nucleus holds the genetic material and controls cell activity.',
            difficulty: 'FOUNDATION',
          },
          {
            position: 2,
            prompt: 'Where does aerobic respiration take place?',
            options: [
              { key: 'A', text: 'Nucleus' },
              { key: 'B', text: 'Mitochondria' },
              { key: 'C', text: 'Chloroplast' },
              { key: 'D', text: 'Cytoplasm only' },
            ],
            correctOption: 'B',
            explanation: 'Mitochondria are the site of aerobic respiration.',
            difficulty: 'FOUNDATION',
          },
        ],
      },
    },
    include: { questions: { orderBy: { position: 'asc' } } },
  });
}

export async function disconnect() {
  await prisma.$disconnect();
}
