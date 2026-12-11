import { execSync } from 'node:child_process';
import { rmSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { TEST_DATABASE_URL } from '../vitest.config.js';

// Recreate the test DB from migrations once per run.
export default function setup(): void {
  const prismaDir = fileURLToPath(new URL('../prisma/', import.meta.url));
  for (const f of ['test.db', 'test.db-journal']) rmSync(prismaDir + f, { force: true });
  execSync('npx prisma migrate deploy', {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    env: { ...process.env, DATABASE_URL: TEST_DATABASE_URL },
    stdio: 'ignore',
  });
}
