import bcrypt from 'bcrypt';
import jwt from 'jsonwebtoken';
import Joi from 'joi';
import { userModel, toPublicUser } from '../../models/user.js';
import { prisma } from '../../models/prisma.js';

const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax',
  secure: process.env.NODE_ENV === 'production',
  maxAge: 7 * 24 * 60 * 60 * 1000,
};

function setSession(res, user) {
  const token = jwt.sign({ id: user.id, role: user.role }, process.env.JWT_SECRET, {
    expiresIn: '7d',
  });
  res.cookie('token', token, cookieOptions);
}

function log(userId, action, details) {
  return prisma.activityLog.create({ data: { userId, action, details } }).catch(() => {});
}

export const schemas = {
  signup: Joi.object({
    name: Joi.string().trim().min(2).max(60).required(),
    email: Joi.string().trim().lowercase().email().required(),
    password: Joi.string().min(8).max(72).required(),
  }),
  login: Joi.object({
    email: Joi.string().trim().lowercase().email().required(),
    password: Joi.string().required(),
  }),
  profile: Joi.object({
    name: Joi.string().trim().min(2).max(60),
    currentPassword: Joi.string(),
    newPassword: Joi.string().min(8).max(72),
  })
    .with('newPassword', 'currentPassword')
    .min(1),
};

export async function signup(req, res, next) {
  try {
    const { name, email, password } = req.body;
    if (await userModel.findByEmail(email)) {
      return res.status(409).json({ message: 'Ye email pehle se registered hai' });
    }
    const passwordHash = await bcrypt.hash(password, 12);
    const user = await userModel.create({ name, email, passwordHash });
    setSession(res, user);
    await log(user.id, 'SIGNUP', email);
    res.status(201).json({ user: toPublicUser(user) });
  } catch (err) {
    next(err);
  }
}

export async function login(req, res, next) {
  try {
    const { email, password } = req.body;
    const user = await userModel.findByEmail(email);
    const ok = user && (await bcrypt.compare(password, user.passwordHash));
    if (!ok) return res.status(401).json({ message: 'Email ya password ghalat hai' });
    if (user.isBlocked) return res.status(403).json({ message: 'Ye account block hai' });

    setSession(res, user);
    await log(user.id, 'LOGIN', email);
    res.json({ user: toPublicUser(user) });
  } catch (err) {
    next(err);
  }
}

export function logout(req, res) {
  res.clearCookie('token', { ...cookieOptions, maxAge: undefined });
  res.json({ message: 'Logout ho gaye' });
}

export function me(req, res) {
  res.json({ user: toPublicUser(req.user) });
}

export async function updateProfile(req, res, next) {
  try {
    const { name, currentPassword, newPassword } = req.body;
    const data = {};
    if (name) data.name = name;

    if (newPassword) {
      const ok = await bcrypt.compare(currentPassword, req.user.passwordHash);
      if (!ok) return res.status(400).json({ message: 'Current password ghalat hai' });
      data.passwordHash = await bcrypt.hash(newPassword, 12);
    }

    const user = await userModel.update(req.user.id, data);
    await log(user.id, 'PROFILE_UPDATE', Object.keys(data).join(', '));
    res.json({ user: toPublicUser(user) });
  } catch (err) {
    next(err);
  }
}