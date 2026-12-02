import { defineConfig } from 'prisma/config';

// O DATABASE_URL nunca fica em arquivo: vem do ambiente (Vercel ou terminal).
// `prisma generate` não precisa dele; `migrate` precisa.
export default defineConfig({
  schema: 'prisma/schema.prisma',
  migrations: { path: 'prisma/migrations' },
  datasource: { url: process.env.DATABASE_URL ?? '' },
});
