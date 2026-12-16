import Joi from 'joi';
import { prisma } from '../../models/prisma.js';
import { AUDIT_QUEUE, getBoss } from '../../services/queue.js';

export const schemas = {
  idParam: Joi.object({ id: Joi.number().integer().positive().required() }),
  users: Joi.object({
    search: Joi.string().trim().max(80).allow(''),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(50).default(15),
  }),
  block: Joi.object({ isBlocked: Joi.boolean().required() }),
  jobs: Joi.object({ state: Joi.string().valid('queued', 'running', 'failed').default('queued') }),
};

const userFields = { id: true, name: true, email: true, role: true, isBlocked: true, createdAt: true };
const auditFields = {
  id: true,
  status: true,
  error: true,
  startedAt: true,
  finishedAt: true,
  website: { select: { url: true } },
};

const handle = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (err) {
    next(err);
  }
};

export const stats = handle(async (req, res) => {
  const [users, blockedUsers, websites, audits, completedAudits, failedAudits, issues] = await Promise.all([
    prisma.user.count(),
    prisma.user.count({ where: { isBlocked: true } }),
    prisma.website.count(),
    prisma.audit.count(),
    prisma.audit.count({ where: { status: 'COMPLETED' } }),
    prisma.audit.count({ where: { status: 'FAILED' } }),
    prisma.issue.count(),
  ]);
  res.json({ stats: { users, blockedUsers, websites, audits, completedAudits, failedAudits, issues } });
});

export const listUsers = handle(async (req, res) => {
  const { search, page, limit } = req.query;
  const where = search
    ? {
        OR: [
          { name: { contains: search, mode: 'insensitive' } },
          { email: { contains: search, mode: 'insensitive' } },
        ],
      }
    : {};
  const [users, total] = await Promise.all([
    prisma.user.findMany({
      where,
      select: userFields,
      orderBy: { createdAt: 'desc' },
      skip: (page - 1) * limit,
      take: limit,
    }),
    prisma.user.count({ where }),
  ]);
  res.json({ users, total, page, limit });
});

async function findOtherUser(req, res) {
  if (req.params.id === req.user.id) {
    res.status(400).json({ message: 'You cannot block or delete your own account' });
    return null;
  }
  const user = await prisma.user.findUnique({ where: { id: req.params.id }, select: userFields });
  if (!user) res.status(404).json({ message: 'User not found' });
  return user;
}

const log = (userId, action, details) =>
  prisma.activityLog.create({ data: { userId, action, details } }).catch(() => {});

export const setBlocked = handle(async (req, res) => {
  const user = await findOtherUser(req, res);
  if (!user) return;
  const { isBlocked } = req.body;
  const updated = await prisma.user.update({ where: { id: user.id }, data: { isBlocked }, select: userFields });
  await log(req.user.id, isBlocked ? 'USER_BLOCKED' : 'USER_UNBLOCKED', user.email);
  res.json({ user: updated });
});

export const removeUser = handle(async (req, res) => {
  const user = await findOtherUser(req, res);
  if (!user) return;
  await prisma.user.delete({ where: { id: user.id } });
  await log(req.user.id, 'USER_DELETED', user.email);
  res.json({ message: 'User deleted' });
});

export const jobs = handle(async (req, res) => {
  await getBoss();
  const states = { queued: ['created', 'retry'], running: ['active'], failed: ['failed'] };
  const [rows, grouped] = await Promise.all([
    prisma.$queryRaw`
      SELECT id::text AS id, data->>'auditId' AS "auditId", state::text AS state,
             output->>'message' AS error, created_on AS "createdOn", started_on AS "startedOn"
      FROM pgboss.job
      WHERE name = ${AUDIT_QUEUE} AND state::text = ANY(${states[req.query.state]})
      ORDER BY created_on DESC LIMIT 50`,
    prisma.$queryRaw`
      SELECT state::text AS state, COUNT(*)::int AS count
      FROM pgboss.job WHERE name = ${AUDIT_QUEUE} GROUP BY state`,
  ]);
  const counts = { queued: 0, running: 0, failed: 0 };
  for (const g of grouped) {
    for (const [key, list] of Object.entries(states)) {
      if (list.includes(g.state)) counts[key] += g.count;
    }
  }
  res.json({ jobs: rows, counts });
});

export const activity = handle(async (req, res) => {
  const [logs, recentAudits, errors] = await Promise.all([
    prisma.activityLog.findMany({
      orderBy: { createdAt: 'desc' },
      take: 30,
      include: { user: { select: { email: true } } },
    }),
    prisma.audit.findMany({ orderBy: { startedAt: 'desc' }, take: 10, select: auditFields }),
    prisma.audit.findMany({
      where: { status: 'FAILED' },
      orderBy: { startedAt: 'desc' },
      take: 10,
      select: auditFields,
    }),
  ]);
  res.json({ logs, recentAudits, errors });
});
