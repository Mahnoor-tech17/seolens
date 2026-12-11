import { prisma } from './prisma.js';

export const userModel = {
  findByEmail: (email) => prisma.user.findUnique({ where: { email } }),
  findById: (id) => prisma.user.findUnique({ where: { id } }),
  create: (data) => prisma.user.create({ data }),
  update: (id, data) => prisma.user.update({ where: { id }, data }),
};

export function toPublicUser(user) {
  const { passwordHash, ...safe } = user;
  return safe;
}