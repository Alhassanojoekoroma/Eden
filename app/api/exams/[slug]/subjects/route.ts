import { handler, ok } from '@/lib/http/response';
import { getExamBySlug } from '@/lib/papers/service';

export const runtime = 'nodejs';

export const GET = handler(
  async (_request: Request, context: { params: Promise<{ slug: string }> }) => {
    const { slug } = await context.params;
    const exam = await getExamBySlug(slug);

    return ok({
      subjects: exam.examSubjects.map((entry) => ({
        id: entry.subject.id,
        slug: entry.subject.slug,
        name: entry.subject.name,
        code: entry.subject.code,
        paperCount: entry.subject._count.papers,
      })),
    });
  },
);
