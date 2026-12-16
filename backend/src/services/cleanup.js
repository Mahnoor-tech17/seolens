import { prisma } from '../models/prisma.js';

const minutesAgo = (m) => new Date(Date.now() - m * 60 * 1000);

export async function failStuckAudits() {
  const { count } = await prisma.audit.updateMany({
    where: {
      OR: [
        { status: { in: ['CRAWLING', 'ANALYZING', 'GENERATING_REPORT'] }, startedAt: { lt: minutesAgo(20) } },
        { status: 'QUEUED', startedAt: { lt: minutesAgo(60) } },
      ],
    },
    data: {
      status: 'FAILED',
      finishedAt: new Date(),
      error: 'The audit took too long and was stopped. Please run it again.',
    },
  });
  if (count) console.log(`Cleanup: ${count} stuck audit(s) marked as failed`);
}
