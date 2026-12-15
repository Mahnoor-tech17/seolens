import { prisma } from './prisma.js';

const FINAL = ['COMPLETED', 'FAILED'];

export const auditModel = {
  create: (websiteId) => prisma.audit.create({ data: { websiteId } }),

  update: (id, data) => prisma.audit.update({ where: { id }, data }),

  findWithWebsite: (id) =>
    prisma.audit.findUnique({ where: { id }, include: { website: true } }),

  findForUser: (id, userId) =>
    prisma.audit.findFirst({
      where: { id, website: { userId } },
      include: {
        website: { select: { id: true, name: true, url: true } },
        issues: { orderBy: [{ severity: 'asc' }, { id: 'asc' }] },
      },
    }),

  statusForUser: (id, userId) =>
    prisma.audit.findFirst({
      where: { id, website: { userId } },
      select: {
        id: true,
        status: true,
        progress: true,
        error: true,
        pagesScanned: true,
        overallScore: true,
      },
    }),

  hasActive: (websiteId) =>
    prisma.audit.findFirst({
      where: { websiteId, status: { notIn: FINAL } },
      select: { id: true },
    }),

  async listForUser(userId, f) {
    const where = {
      website: {
        userId,
        ...(f.search && {
          OR: [
            { name: { contains: f.search, mode: 'insensitive' } },
            { url: { contains: f.search, mode: 'insensitive' } },
          ],
        }),
      },
    };

    if (f.severity || f.category) {
      where.issues = {
        some: {
          ...(f.severity && { severity: f.severity }),
          ...(f.category && { category: f.category }),
        },
      };
    }
    if (f.from || f.to) {
      where.startedAt = {
        ...(f.from && { gte: f.from }),
        ...(f.to && { lte: f.to }),
      };
    }

    const orderBy =
      f.sort === 'score'
        ? { overallScore: { sort: f.order, nulls: 'last' } }
        : { startedAt: f.order };

    const [audits, total] = await Promise.all([
      prisma.audit.findMany({
        where,
        orderBy,
        skip: (f.page - 1) * f.limit,
        take: f.limit,
        include: {
          website: { select: { id: true, name: true, url: true } },
          _count: { select: { issues: true } },
        },
      }),
      prisma.audit.count({ where }),
    ]);
    return { audits, total };
  },

  saveResults(id, { issues, categoryScores, overallScore, pagesScanned, metrics, suggestions }) {
    return prisma.$transaction([
      prisma.issue.deleteMany({ where: { auditId: id } }),
      prisma.issue.createMany({
        data: issues.map((i) => ({
          auditId: id,
          category: i.category,
          severity: i.severity,
          title: i.title,
          description: i.description,
          evidence: i.evidence,
          affectedUrls: i.affectedUrls,
          recommendation: i.recommendation,
          aiExplanation: i.aiExplanation ?? null,
        })),
      }),
      prisma.audit.update({
        where: { id },
        data: { categoryScores, overallScore, pagesScanned, metrics, suggestions: suggestions ?? undefined },
      }),
    ]);
  },
};