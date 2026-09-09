import { handler, ok } from '@/lib/http/response';
import { listTopicsForSubject } from '@/lib/papers/service';

export const runtime = 'nodejs';

export const GET = handler(
  async (_request: Request, context: { params: Promise<{ slug: string }> }) => {
    const { slug } = await context.params;
    const subject = await listTopicsForSubject(slug);
    return ok({
      subject: { id: subject.id, name: subject.name, slug: subject.slug },
      topics: subject.topics,
    });
  },
);
