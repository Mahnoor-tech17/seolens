import 'dotenv/config';
import { getBoss, stopQueue, AUDIT_QUEUE } from '../services/queue.js';
import { runAudit } from '../services/auditRunner.js';

const boss = await getBoss();

await boss.work(AUDIT_QUEUE, async (jobs) => {
  const list = Array.isArray(jobs) ? jobs : [jobs];
  for (const job of list) {
    await runAudit(job.data.auditId);
  }
});

console.log('Audit worker chal raha hai, jobs ka intezar hai...');

async function shutdown() {
  await stopQueue();
  process.exit(0);
}
process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);