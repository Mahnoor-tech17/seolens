import app from './app.js';
import { prisma } from './models/prisma.js';
import { getBoss } from './services/queue.js';

const port = process.env.PORT || 5000;

async function start() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    console.log('Database connected (Neon PostgreSQL)');
  } catch (err) {
    console.error('Database connect nahi hua:', err.message);
    process.exit(1);
  }

  try {
    await getBoss();
    console.log('Job queue tayyar hai (pg-boss)');
  } catch (err) {
    console.error('Queue start nahi hui:', err.message);
    process.exit(1);
  }

  app.listen(port, () => {
    console.log(`SEOLens API chal rahi hai: http://localhost:${port}`);
  });
}

start();