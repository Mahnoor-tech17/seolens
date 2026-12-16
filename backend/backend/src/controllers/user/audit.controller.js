import Joi from 'joi';
import { auditModel } from '../../models/audit.js';
import { websiteModel } from '../../models/website.js';
import { prisma } from '../../models/prisma.js';
import { assertSafeUrl } from '../../services/ssrf.js';
import { enqueueAudit } from '../../services/queue.js';
import { countBySeverity } from '../../services/scoring.js';

const id = Joi.number().integer().positive();

export const schemas = {
  idParam: Joi.object({ id: id.required() }),
  create: Joi.object({
    websiteId: id,
    url: Joi.string().trim().max(2048),
  }).xor('websiteId', 'url'),
  list: Joi.object({
    search: Joi.string().trim().max(80),
    severity: Joi.string().uppercase().valid('CRITICAL', 'HIGH', 'MEDIUM', 'LOW'),
    category: Joi.string()
      .lowercase()
      .valid('seo', 'performance', 'accessibility', 'content', 'mobile', 'security'),
    from: Joi.date().iso(),
    to: Joi.date().iso(),
    sort: Joi.string().valid('date', 'score').default('date'),
    order: Joi.string().valid('asc', 'desc').default('desc'),
    page: Joi.number().integer().min(1).default(1),
    limit: Joi.number().integer().min(1).max(50).default(10),
  }),
  compare: Joi.object({ a: id.required(), b: id.required() }),
};

function log(userId, action, details) {
  return prisma.activityLog.create({ data: { userId, action, details } }).catch(() => {});
}

export async function create(req, res, next) {
  try {
    let website;
    if (req.body.websiteId) {
      website = await websiteModel.findOwned(req.body.websiteId, req.user.id);
      if (!website) return res.status(404).json({ message: 'Website not found' });
      await assertSafeUrl(website.url);
    } else {
      const url = await assertSafeUrl(req.body.url);
      website =
        (await websiteModel.findByUrl(req.user.id, url)) ||
        (await websiteModel.create({
          userId: req.user.id,
          name: new URL(url).hostname,
          url,
        }));
    }

    if (await auditModel.hasActive(website.id)) {
      return res.status(409).json({ message: 'An audit is already running for this website' });
    }

    const audit = await auditModel.create(website.id);
    try {
      await enqueueAudit(audit.id);
    } catch (err) {
      await auditModel.update(audit.id, {
        status: 'FAILED',
        error: 'The audit could not be added to the queue',
      });
      throw err;
    }

    await log(req.user.id, 'AUDIT_STARTED', `${website.url} (audit ${audit.id})`);
    res.status(202).json({
      audit: {
        id: audit.id,
        websiteId: website.id,
        status: audit.status,
        progress: audit.progress,
      },
    });
  } catch (err) {
    next(err);
  }
}

export async function list(req, res, next) {
  try {
    const { audits, total } = await auditModel.listForUser(req.user.id, req.query);
    res.json({ audits, total, page: req.query.page, limit: req.query.limit });
  } catch (err) {
    next(err);
  }
}

export async function getOne(req, res, next) {
  try {
    const audit = await auditModel.findForUser(req.params.id, req.user.id);
    if (!audit) return res.status(404).json({ message: 'Audit not found' });
    res.json({ audit, severityCounts: countBySeverity(audit.issues) });
  } catch (err) {
    next(err);
  }
}

export async function status(req, res, next) {
  try {
    const audit = await auditModel.statusForUser(req.params.id, req.user.id);
    if (!audit) return res.status(404).json({ message: 'Audit not found' });
    res.json({ audit });
  } catch (err) {
    next(err);
  }
}

export async function compare(req, res, next) {
  try {
    const [a, b] = await Promise.all([
      auditModel.findForUser(req.query.a, req.user.id),
      auditModel.findForUser(req.query.b, req.user.id),
    ]);
    if (!a || !b) return res.status(404).json({ message: 'Audit not found' });
    if (a.website.id !== b.website.id) {
      return res.status(400).json({ message: 'Both audits must belong to the same website' });
    }
    if (a.status !== 'COMPLETED' || b.status !== 'COMPLETED') {
      return res.status(400).json({ message: 'Both audits must be complete' });
    }

    const key = (i) => `${i.category}::${i.title}`;
    const aKeys = new Set(a.issues.map(key));
    const bKeys = new Set(b.issues.map(key));

    const categories = {};
    for (const cat of new Set([
      ...Object.keys(a.categoryScores || {}),
      ...Object.keys(b.categoryScores || {}),
    ])) {
      const before = a.categoryScores?.[cat] ?? null;
      const after = b.categoryScores?.[cat] ?? null;
      categories[cat] = {
        before,
        after,
        change: before !== null && after !== null ? after - before : null,
      };
    }

    res.json({
      before: { id: a.id, startedAt: a.startedAt, overallScore: a.overallScore },
      after: { id: b.id, startedAt: b.startedAt, overallScore: b.overallScore },
      overallChange: b.overallScore - a.overallScore,
      categories,
      resolvedIssues: a.issues.filter((i) => !bKeys.has(key(i))),
      newIssues: b.issues.filter((i) => !aKeys.has(key(i))),
      unchangedCount: b.issues.filter((i) => aKeys.has(key(i))).length,
    });
  } catch (err) {
    next(err);
  }
}