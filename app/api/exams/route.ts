import { handler, ok } from '@/lib/http/response';
import { listExams } from '@/lib/papers/service';

export const runtime = 'nodejs';
export const revalidate = 300;

export const GET = handler(async () => {
  const exams = await listExams();
  return ok({
    exams: exams.map((exam) => ({
      id: exam.id,
      slug: exam.slug,
      name: exam.name,
      examType: exam.examType,
      level: exam.level,
      description: exam.description,
      paperCount: exam._count.papers,
    })),
  });
});
