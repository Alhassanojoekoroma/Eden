import 'server-only';
import { notFound as nextNotFound, redirect } from 'next/navigation';
import { getCurrentUser } from '@/lib/auth/session';
import { AppError } from '@/lib/http/errors';
import { requireTeachingContext, type TeachingContext } from './authorization';

/**
 * Resolves the teaching context for a page, or leaves the request.
 *
 * A caller with no membership gets the ordinary 404 page rather than a refusal,
 * so browsing school ids cannot be used to discover which schools exist. A
 * guest is sent to sign in and returned here afterwards.
 */
export async function teachingPageContext(
  schoolId: string,
  returnPath: string,
): Promise<TeachingContext> {
  const user = await getCurrentUser();
  if (!user) redirect(`/login?next=${encodeURIComponent(returnPath)}`);

  try {
    return await requireTeachingContext(schoolId);
  } catch (error) {
    if (error instanceof AppError && (error.status === 404 || error.status === 403)) {
      nextNotFound();
    }
    throw error;
  }
}
