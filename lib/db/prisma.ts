import 'server-only';
import { PrismaClient } from '@prisma/client';
import { env } from '@/lib/env';

/**
 * Single Prisma instance. In development Next.js hot-reloads modules, so the
 * client is stashed on globalThis to avoid exhausting the connection pool.
 *
 * Data-access rules (ERD spec section 9):
 *  - Prisma is never imported from a Client Component.
 *  - Feature code goes through the repositories in lib/<domain>/, not raw queries.
 */
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };

export const prisma: PrismaClient =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: env().NODE_ENV === 'development' ? ['warn', 'error'] : ['error'],
  });

if (env().NODE_ENV !== 'production') {
  globalForPrisma.prisma = prisma;
}
