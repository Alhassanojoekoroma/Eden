// Starter template for Prisma ORM 7; copy to actual project as prisma.config.ts
// Check your installed Prisma minor version before use; verify export path.
import "dotenv/config";
import { defineConfig, env } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: { path: "prisma/migrations" },
  datasource: { url: env("DIRECT_URL") }, // direct Neon URL for CLI/migrations
});
