import "dotenv/config";
import { defineConfig } from "prisma/config";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    // The Prisma CLI (migrations) uses Neon's direct connection, not the pooled one.
    url: process.env["DIRECT_URL"],
  },
});
