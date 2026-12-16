import jwt from 'jsonwebtoken';
import { userModel } from '../models/user.js';

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.token;
    if (!token) return res.status(401).json({ message: 'Please log in first' });

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await userModel.findById(payload.id);
    if (!user || user.isBlocked) {
      return res.status(401).json({ message: 'Account not available' });
    }
    req.user = user;
    next();
  } catch {
    res.status(401).json({ message: 'Your session has expired, please log in again' });
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ message: 'Admins only' });
  }
  next();
}