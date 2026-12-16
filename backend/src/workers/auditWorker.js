import 'dotenv/config';
import { getBoss, stopQueue, AUDIT_QUEUE } from '../services/queue.js';
import { runAudit } from '../services/auditRunner.js';
import { failStuckAudits } from '../services/cleanup.js';

const boss = await getBoss();

const cleanup = () => failStuckAudits().catch((err) => console.error('Cleanup failed:', err.message));
await cleanup();
setInterval(cleanup, 5 * 60 * 1000);

await boss.work(AUDIT_QUEUE, async (jobs) => {
  const list = Array.isArray(jobs) ? jobs : [jobs];
  for (const job of list) {
    await runAudit(job.data.auditId);
  }
});

console.log('Audit worker is running and waiting for jobs...');

async function shutdown() {
  await stopQueue();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
