import 'server-only';
import type { UserRole } from '@prisma/client';
import { prisma } from '@/lib/db/prisma';
import { forbidden, notFound } from '@/lib/http/errors';
import { requireUser, type SessionUser } from '@/lib/auth/session';

/**
 * Phase 2 authorisation: school-scoped, not platform-scoped.
 *
 * The important property here is that `User.role === 'TEACHER'` grants nothing
 * on its own. Every check resolves a SchoolMembership row, so a teacher at one
 * school cannot reach another school by changing an id — the tenant boundary is
 * enforced by the query, not by a filter the caller could forget.
 *
 * Phase 2 UI is not built yet; these guards exist so that when it is, there is
 * one place the rules live and one place to test them.
 */

export interface TeachingContext {
  user: SessionUser;
  membershipId: string;
  schoolId: string;
  schoolName: string;
  role: UserRole;
}

const TEACHING_ROLES: UserRole[] = ['TEACHER', 'SCHOOL_ADMIN'];

/** Every school this user teaches or administers. Empty for a student. */
export async function listTeachingMemberships(userId: string) {
  return prisma.schoolMembership.findMany({
    where: { userId, role: { in: TEACHING_ROLES } },
    orderBy: { createdAt: 'asc' },
    select: {
      id: true,
      role: true,
      school: { select: { id: true, name: true, code: true } },
    },
  });
}

/**
 * Resolves the caller's membership of one school, or refuses.
 *
 * Returns 404 rather than 403 for a school the caller has no membership of, so
 * the endpoint cannot be used to discover which schools exist.
 */
export async function requireTeachingContext(schoolId: string): Promise<TeachingContext> {
  const user = await requireUser();

  const membership = await prisma.schoolMembership.findUnique({
    where: { schoolId_userId: { schoolId, userId: user.id } },
    select: {
      id: true,
      role: true,
      school: { select: { id: true, name: true } },
    },
  });

  if (!membership || !TEACHING_ROLES.includes(membership.role)) {
    throw notFound('That school is not available.');
  }

  return {
    user,
    membershipId: membership.id,
    schoolId: membership.school.id,
    schoolName: membership.school.name,
    role: membership.role,
  };
}

/** Narrows a teaching context to school administrators. */
export function requireSchoolAdmin(context: TeachingContext): TeachingContext {
  if (context.role !== 'SCHOOL_ADMIN') {
    throw forbidden('Only a school administrator can do that.');
  }
  return context;
}

/**
 * Loads a mock exam only if it belongs to the caller's school.
 * The school id is part of the query, so an exam id from elsewhere finds nothing.
 */
export async function requireMockExamInSchool(params: {
  mockExamId: string;
  schoolId: string;
}) {
  const exam = await prisma.mockExam.findFirst({
    where: { id: params.mockExamId, schoolId: params.schoolId },
    select: {
      id: true,
      title: true,
      status: true,
      durationMinutes: true,
      opensAt: true,
      closesAt: true,
      createdById: true,
      subject: { select: { id: true, name: true, slug: true } },
      exam: { select: { name: true, examType: true } },
      _count: { select: { questions: true, attempts: true, assignments: true } },
    },
  });

  if (!exam) throw notFound('That mock examination was not found.');
  return exam;
}

/** Whether a student may open a mock exam right now. Time is server-side. */
export function mockExamAvailability(exam: {
  status: string;
  opensAt: Date | null;
  closesAt: Date | null;
}): { open: boolean; reason: string } {
  const now = Date.now();

  if (exam.status === 'DRAFT') {
    return { open: false, reason: 'This examination has not been released yet.' };
  }
  if (exam.status === 'ARCHIVED' || exam.status === 'CLOSED') {
    return { open: false, reason: 'This examination is closed.' };
  }
  if (exam.opensAt && now < exam.opensAt.getTime()) {
    return { open: false, reason: 'This examination has not opened yet.' };
  }
  if (exam.closesAt && now > exam.closesAt.getTime()) {
    return { open: false, reason: 'This examination has closed.' };
  }

  return { open: true, reason: 'This examination is open.' };
}
