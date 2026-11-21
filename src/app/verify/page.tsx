import { AccessPage } from "@/components/access-page";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ error?: string }>;
}) {
  return <AccessPage screen="verify" error={(await searchParams).error} />;
}
