import { AccessPage } from "@/components/access-page";
export const dynamic = "force-dynamic";
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{
    error?: string;
    next?: string;
    callbackUrl?: string;
  }>;
}) {
  const { error, next, callbackUrl } = await searchParams;
  return (
    <AccessPage
      screen="signin"
      error={error}
      destination={next ?? callbackUrl}
    />
  );
}
