import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "@/generated/prisma/client";

const scope = globalThis as typeof globalThis & { edenDb?: PrismaClient };

export function database() {
  if (!process.env.DATABASE_URL) throw new Error("DATABASE_URL is missing");
  if (scope.edenDb) return scope.edenDb;
  const url = new URL(process.env.DATABASE_URL);
  if (url.hostname.endsWith(".neon.tech"))
    url.searchParams.set("sslmode", "verify-full");
  return (scope.edenDb ??= new PrismaClient({
    adapter: new PrismaPg({
      connectionString: url.href,
      max: 4,
      connectionTimeoutMillis: url.hostname === "127.0.0.1" ? 3000 : 8000,
      statement_timeout: 12000,
    }),
    transactionOptions: { maxWait: 15000, timeout: 18000 },
  }));
}
