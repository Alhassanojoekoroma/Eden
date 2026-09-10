import { afterAll, beforeEach, describe, expect, it } from 'vitest';
import {
  listTeachingMemberships,
  mockExamAvailability,
  requireMockExamInSchool,
  requireSchoolAdmin,
  type TeachingContext,
} from '@/lib/teaching/authorization';
import { createUser, disconnect, prisma, resetDatabase, seedFixtures, type Fixtures } from './helpers';

/**
 * Phase 2 authorisation boundary.
 *
 * The property under test is tenancy: a teacher at one school must not be able
 * to reach another school by supplying its id. These run against the real
 * database so the scoping is proven by the queries themselves, not by a mock.
 */

let fixtures: Fixtures;
let teacherA: { id: string };
let teacherB: { id: string };
let student: { id: string };
let schoolA: { id: string };
let schoolB: { id: string };
let examInA: { id: string };

beforeEach(async () => {
  await resetDatabase();
  fixtures = await seedFixtures();

  teacherA = await createUser('teacher-a@example.com', 'Teacher A');
  teacherB = await createUser('teacher-b@example.com', 'Teacher B');
  student = await createUser('student@example.com', 'Student');

  await prisma.user.updateMany({
    where: { id: { in: [teacherA.id, teacherB.id] } },
    data: { role: 'TEACHER' },
  });

  schoolA = await prisma.school.create({
    data: { name: 'Freetown Secondary', code: 'FTS-01' },
    select: { id: true },
  });
  schoolB = await prisma.school.create({
    data: { name: 'Bo Secondary', code: 'BOS-01' },
    select: { id: true },
  });

  await prisma.schoolMembership.create({
    data: { schoolId: schoolA.id, userId: teacherA.id, role: 'TEACHER' },
  });
  await prisma.schoolMembership.create({
    data: { schoolId: schoolB.id, userId: teacherB.id, role: 'TEACHER' },
  });

  examInA = await prisma.mockExam.create({
    data: {
      schoolId: schoolA.id,
      createdById: teacherA.id,
      subjectId: fixtures.subjectId,
      title: 'End of term biology mock',
      durationMinutes: 90,
      accessCode: 'ABC12345',
      status: 'DRAFT',
    },
    select: { id: true },
  });
});

afterAll(async () => {
  await disconnect();
});

describe('teaching memberships', () => {
  it('lists only the schools the user belongs to', async () => {
    const memberships = await listTeachingMemberships(teacherA.id);
    expect(memberships).toHaveLength(1);
    expect(memberships[0]?.school.id).toBe(schoolA.id);
  });

  it('returns nothing for a student, even one with a TEACHER role set', async () => {
    // Role alone must grant nothing — membership is the gate.
    await prisma.user.update({ where: { id: student.id }, data: { role: 'TEACHER' } });
    expect(await listTeachingMemberships(student.id)).toHaveLength(0);
  });

  it('ignores a membership whose role is not a teaching role', async () => {
    await prisma.schoolMembership.create({
      data: { schoolId: schoolB.id, userId: student.id, role: 'STUDENT' },
    });
    expect(await listTeachingMemberships(student.id)).toHaveLength(0);
  });
});

describe('mock exam tenancy', () => {
  it('loads an exam that belongs to the caller school', async () => {
    const exam = await requireMockExamInSchool({
      mockExamId: examInA.id,
      schoolId: schoolA.id,
    });
    expect(exam.title).toBe('End of term biology mock');
  });

  it('refuses an exam id from another school', async () => {
    // Teacher B supplying an exam id from school A must find nothing.
    await expect(
      requireMockExamInSchool({ mockExamId: examInA.id, schoolId: schoolB.id }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('refuses an unknown exam id', async () => {
    await expect(
      requireMockExamInSchool({ mockExamId: 'clzzzzzzzzzzzzzzzzzzzzzzz', schoolId: schoolA.id }),
    ).rejects.toMatchObject({ status: 404 });
  });

  it('scopes a listing to one school', async () => {
    await prisma.mockExam.create({
      data: {
        schoolId: schoolB.id,
        createdById: teacherB.id,
        subjectId: fixtures.subjectId,
        title: 'Bo mock',
        durationMinutes: 60,
        accessCode: 'XYZ98765',
      },
    });

    const inA = await prisma.mockExam.findMany({ where: { schoolId: schoolA.id } });
    expect(inA).toHaveLength(1);
    expect(inA[0]?.title).toBe('End of term biology mock');
  });

  it('keeps access codes unique across the platform', async () => {
    await expect(
      prisma.mockExam.create({
        data: {
          schoolId: schoolB.id,
          createdById: teacherB.id,
          subjectId: fixtures.subjectId,
          title: 'Duplicate code',
          durationMinutes: 60,
          accessCode: 'ABC12345',
        },
      }),
    ).rejects.toMatchObject({ code: 'P2002' });
  });
});

describe('school administrator guard', () => {
  const context = (role: 'TEACHER' | 'SCHOOL_ADMIN'): TeachingContext => ({
    user: {
      id: 'u1',
      email: 'x@example.com',
      displayName: 'X',
      role,
      examFocus: null,
      classLevel: null,
      phone: null,
    },
    membershipId: 'm1',
    schoolId: 's1',
    schoolName: 'School',
    role,
  });

  it('allows a school administrator', () => {
    expect(() => requireSchoolAdmin(context('SCHOOL_ADMIN'))).not.toThrow();
  });

  it('refuses a plain teacher', () => {
    expect(() => requireSchoolAdmin(context('TEACHER'))).toThrowError(/administrator/i);
  });
});

describe('mockExamAvailability', () => {
  const hoursFromNow = (hours: number) => new Date(Date.now() + hours * 3_600_000);

  it('refuses a draft', () => {
    const result = mockExamAvailability({ status: 'DRAFT', opensAt: null, closesAt: null });
    expect(result.open).toBe(false);
    expect(result.reason).toMatch(/not been released/i);
  });

  it('refuses a closed examination', () => {
    expect(
      mockExamAvailability({ status: 'CLOSED', opensAt: null, closesAt: null }).open,
    ).toBe(false);
  });

  it('refuses before the window opens', () => {
    const result = mockExamAvailability({
      status: 'SCHEDULED',
      opensAt: hoursFromNow(2),
      closesAt: hoursFromNow(4),
    });
    expect(result.open).toBe(false);
    expect(result.reason).toMatch(/not opened yet/i);
  });

  it('refuses after the window closes', () => {
    const result = mockExamAvailability({
      status: 'OPEN',
      opensAt: hoursFromNow(-4),
      closesAt: hoursFromNow(-1),
    });
    expect(result.open).toBe(false);
    expect(result.reason).toMatch(/has closed/i);
  });

  it('allows inside the window', () => {
    const result = mockExamAvailability({
      status: 'OPEN',
      opensAt: hoursFromNow(-1),
      closesAt: hoursFromNow(1),
    });
    expect(result.open).toBe(true);
  });

  it('allows an open examination with no window set', () => {
    expect(mockExamAvailability({ status: 'OPEN', opensAt: null, closesAt: null }).open).toBe(
      true,
    );
  });
});

describe('cascade behaviour', () => {
  it('removes a school exams and memberships when the school is deleted', async () => {
    await prisma.school.delete({ where: { id: schoolA.id } });

    expect(await prisma.mockExam.count({ where: { id: examInA.id } })).toBe(0);
    expect(await prisma.schoolMembership.count({ where: { userId: teacherA.id } })).toBe(0);
    // The teacher account itself survives.
    expect(await prisma.user.count({ where: { id: teacherA.id } })).toBe(1);
  });

  it('refuses to delete a teacher who still authors an exam', async () => {
    // Restrict on createdBy: deleting the author would orphan the paper.
    await expect(prisma.user.delete({ where: { id: teacherA.id } })).rejects.toThrow();
  });
});
