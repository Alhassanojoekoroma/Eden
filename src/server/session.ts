import { cache } from "react";
import { auth } from "@/auth";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { AppError } from "./errors";
import { profileFor } from "./catalogue";
import { privacyVersion } from "@/lesson/contracts";
import { withDestination } from "@/navigation";

export const sessionId = cache(async function sessionId() {
  await connection();
  if (!process.env.AUTH_SECRET || !process.env.DATABASE_URL) return null;
  return (await auth())?.user?.id ?? null;
});
export async function requireUser() {
  const id = await sessionId();
  if (!id) throw new AppError("UNAUTHENTICATED", 401, "Sign in to continue.");
  return id;
}
export async function pageUser(destination = "/home", consent = true) {
  const id = await sessionId();
  if (!id) redirect(withDestination("/signin", destination));
  const profile = await profileFor(id);
  if (consent && profile?.consentVersion !== privacyVersion)
    redirect(withDestination("/onboarding", destination));
  return { id, profile };
}
