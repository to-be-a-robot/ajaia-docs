// Entry point for `prisma db seed` / `prisma migrate reset`. The logic lives in src/seed.ts
// so the server can also run it on startup.
import { prisma } from '../src/db.js';
import { seed } from '../src/seed.js';

try {
  await seed(prisma);
  console.log('Seed complete');
} finally {
  await prisma.$disconnect();
}
