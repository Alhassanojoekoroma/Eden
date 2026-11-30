# Neon + Prisma reference setup — not executable app repository

1. Create **Neon development database/branch**, obtain *pooled* `DATABASE_URL` for normal application traffic, *direct* `DIRECT_URL` for Prisma CLI migrations. Store credentials only in secure environment variables; `*.env` is gitignored.
2. Install compatible versions of `prisma`, `@prisma/client`, `@prisma/adapter-pg` or `@prisma/adapter-neon` and `pg` when relevant, plus Auth.js and `@auth/prisma-adapter`. Confirm version compatibility, Node runtime and packaging (Prisma 7 documentation is referenced).
3. Copy `schemas/schema.prisma` into your app's Prisma schema location, and use `schemas/prisma.config.example.ts` as a **starting point only** for your actual `prisma.config.ts`.
4. For Prisma 7+, use generator `prisma-client` and explicit output, import generated client from that output, instantiate via supported adapter, e.g. `new PrismaClient({ adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }) })`. Correct package and initialization depend on chosen exact versions; do not hard-code examples from older Prisma 6 tutorials.
5. Generate and review migration on dev: `npx prisma migrate dev --name initial`. Apply to staging/prod with `npx prisma migrate deploy` in release workflow. Seed only reviewed original exercises.
6. Auth.js Google provider requires `AUTH_SECRET`, `AUTH_GOOGLE_ID`, `AUTH_GOOGLE_SECRET`, HTTPS and precise redirect URI for each environment. Configure verified user/session in server routes and ownership checks.
7. Do not use Neon pooled URL for Prisma migrations; do not depend on Supabase Auth or Supabase automatic policies. Consider Postgres RLS later as explicitly implemented defense-in-depth, not something enabled by default.

**Official references:**
- https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/postgresql
- https://www.prisma.io/docs/orm/v7/core-concepts/supported-databases/database-drivers
- https://www.prisma.io/docs/guides/upgrade-prisma-orm/v7
- https://neon.com/docs/guides/prisma
- https://authjs.dev/getting-started/providers/google
- https://authjs.dev/getting-started/adapters/prisma
