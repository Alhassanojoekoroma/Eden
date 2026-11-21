import NextAuth, { type DefaultSession } from "next-auth";
import Google from "next-auth/providers/google";
import { eligibleReviewer, localReview } from "@/server/mail";
import { sessionAdapter } from "@/server/auth-adapter";

declare module "next-auth" {
  interface Session {
    user: { id: string } & DefaultSession["user"];
  }
}

export function googleReady() {
  return Boolean(
    process.env.AUTH_GOOGLE_ID &&
      process.env.AUTH_GOOGLE_SECRET &&
      process.env.AUTH_SECRET &&
      process.env.DATABASE_URL,
  );
}

export const { handlers, auth, signIn, signOut } = NextAuth(() => ({
  adapter: process.env.DATABASE_URL ? sessionAdapter() : undefined,
  providers: googleReady()
    ? [
        Google({
          clientId: process.env.AUTH_GOOGLE_ID,
          clientSecret: process.env.AUTH_GOOGLE_SECRET,
          checks: ["pkce", "state", "nonce"],
          authorization: { params: { scope: "openid email" } },
          profile(profile) {
            return {
              id: profile.sub,
              email: profile.email?.trim().toLowerCase(),
              name: null,
              image: null,
            };
          },
          // Only the stable provider identity is needed for future sign-ins.
          account() {
            return {};
          },
        }),
      ]
    : [],
  session: {
    strategy: "database",
    maxAge: 7 * 24 * 3600,
    updateAge: 24 * 3600,
  },
  pages: { signIn: "/signin", error: "/signin" },
  logger: {
    error(error) {
      console.warn("EDEN sign-in error", {
        type:
          "type" in error && typeof error.type === "string"
            ? error.type
            : "AuthError",
      });
    },
    warn(code) {
      console.warn("EDEN sign-in warning", { code });
    },
  },
  callbacks: {
    signIn({ account, profile }) {
      return (
        account?.provider === "google" &&
        profile?.email_verified === true &&
        typeof profile.email === "string" &&
        localReview() &&
        eligibleReviewer(profile.email)
      );
    },
    session({ session, user }) {
      return { ...session, user: { ...session.user, id: user.id } };
    },
    redirect({ url, baseUrl }) {
      const origin = new URL(process.env.AUTH_URL || baseUrl).origin;
      try {
        const target = new URL(url, origin);
        return target.origin === origin ? target.href : origin;
      } catch {
        return origin;
      }
    },
  },
}));
