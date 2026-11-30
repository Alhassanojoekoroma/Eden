import { PrismaAdapter } from "@auth/prisma-adapter";
import type { Adapter } from "next-auth/adapters";
import { database } from "./db";
import { digest } from "./passwords";

export function sessionAdapter(): Adapter {
  const base = PrismaAdapter(database());
  return {
    ...base,
    async getUserByEmail(email) {
      const found = await database().user.findFirst({
        where: { email: { equals: email, mode: "insensitive" } },
        select: { id: true },
      });
      return found ? base.getUser!(found.id) : null;
    },
    async linkAccount(data) {
      if (
        await database().passwordCredential.findUnique({
          where: { userId: data.userId },
        })
      )
        throw Error("Explicit account linking is unavailable.");
      await base.linkAccount!(data);
    },
    async createSession(data) {
      const session = await base.createSession!({
        ...data,
        sessionToken: digest(data.sessionToken),
      });
      return { ...session, sessionToken: data.sessionToken };
    },
    async getSessionAndUser(token) {
      const found = await base.getSessionAndUser!(digest(token));
      return found
        ? { ...found, session: { ...found.session, sessionToken: token } }
        : null;
    },
    async updateSession(data) {
      const updated = await base.updateSession!({
        ...data,
        sessionToken: digest(data.sessionToken),
      });
      return updated
        ? { ...updated, sessionToken: data.sessionToken }
        : updated;
    },
    async deleteSession(token) {
      await database().session.deleteMany({
        where: { sessionToken: digest(token) },
      });
    },
  };
}
