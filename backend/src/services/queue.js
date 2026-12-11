import * as pgBoss from 'pg-boss';

const PgBoss = pgBoss.PgBoss || pgBoss.default;

export const AUDIT_QUEUE = 'run-audit';

let ready;

async function init() {
  const connectionString = process.env.DIRECT_URL || process.env.DATABASE_URL;
  const boss = new PgBoss(connectionString);
  boss.on('error', (err) => console.error('[queue]', err.message));
  await boss.start();
  try {
    await boss.createQueue(AUDIT_QUEUE);
  } catch (err) {
    if (!/already exists/i.test(String(err.message))) throw err;
  }
  return boss;
}

export function getBoss() {
  ready ??= init();
  return ready;
}

export async function enqueueAudit(auditId) {
  const boss = await getBoss();
  return boss.send(
    AUDIT_QUEUE,
    { auditId },
    { retryLimit: 0, expireInSeconds: 20 * 60 }
  );
}

export async function stopQueue() {
  if (!ready) return;
  const boss = await ready;
  await boss.stop();
}