import { notFound } from "next/navigation";
import { pageUser } from "@/server/session";
import { readMock } from "@/server/mocks";
import { AppError } from "@/server/errors";
import { MockRunner } from "@/components/mock-runner";
export default async function Mock({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: mockId } = await params;
  const { id } = await pageUser("/mocks/" + mockId);
  const exam = await readMock(id, mockId).catch((error) => {
    if (error instanceof AppError && error.status === 404) notFound();
    throw error;
  });
  return <MockRunner initial={exam} />;
}
