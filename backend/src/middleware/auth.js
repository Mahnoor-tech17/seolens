import jwt from 'jsonwebtoken';
import { userModel } from '../models/user.js';

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.token;
    if (!token) return res.status(401).json({ message: 'Pehle login karein' });

    const payload = jwt.verify(token, process.env.JWT_SECRET);
    const user = await userModel.findById(payload.id);
    if (!user || user.isBlocked) {
      return res.status(401).json({ message: 'Account available nahi' });
    }
    req.user = user;
    next();
  } catch {
    res.status(401).json({ message: 'Session khatam ho gaya, dobara login karein' });
  }
}

export function requireAdmin(req, res, next) {
  if (req.user?.role !== 'admin') {
    return res.status(403).json({ message: 'Sirf admin ke liye' });
  }
  next();
}