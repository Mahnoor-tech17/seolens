import { prisma } from './prisma.js';

export const websiteModel = {
  listByUser: (userId) =>
    prisma.website.findMany({
      where: { userId },
      orderBy: { createdAt: 'desc' },
    }),

  findOwned: (id, userId) => prisma.website.findFirst({ where: { id, userId } }),

  findByUrl: (userId, url) => prisma.website.findFirst({ where: { userId, url } }),

  create: (data) => prisma.website.create({ data }),

  async update(id, userId, data) {
    const result = await prisma.website.updateMany({ where: { id, userId }, data });
    if (result.count === 0) return null;
    return prisma.website.findUnique({ where: { id } });
  },

  async remove(id, userId) {
    const result = await prisma.website.deleteMany({ where: { id, userId } });
    return result.count > 0;
  },
};