import { createApp } from './app.js';
import { prisma } from './db.js';
import { seed } from './seed.js';

// Railway (and most hosts) set PORT; fall back to 3001 locally.
const port = Number(process.env.PORT) || 3001;

await seed(prisma);

createApp().listen(port, () => {
  console.log(`Server listening on http://localhost:${port}`);
});
