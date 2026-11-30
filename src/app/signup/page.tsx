import { AccessPage } from "@/components/access-page";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next } = await searchParams;
  return <AccessPage screen="signup" error={error} destination={next} />;
}
