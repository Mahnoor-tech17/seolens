import { Router } from 'express';
import { validate } from '../middleware/validate.js';
import { requireAuth } from '../middleware/auth.js';
import { authLimiter, auditLimiter, chatLimiter } from '../middleware/rateLimit.js';
import * as auth from '../controllers/user/auth.controller.js';
import * as website from '../controllers/user/website.controller.js';
import * as audit from '../controllers/user/audit.controller.js';
import * as report from '../controllers/user/report.controller.js';
import Joi from 'joi';
import * as chat from '../controllers/user/chat.controller.js';

const router = Router();

// Auth
router.post('/auth/signup', authLimiter, validate(auth.schemas.signup), auth.signup);
router.post('/auth/login', authLimiter, validate(auth.schemas.login), auth.login);
router.post('/auth/logout', auth.logout);
router.get('/auth/me', requireAuth, auth.me);
router.put('/auth/profile', requireAuth, validate(auth.schemas.profile), auth.updateProfile);

// Websites
router.get('/websites', requireAuth, website.list);
router.post('/websites', requireAuth, validate(website.schemas.create), website.create);
router.put(
  '/websites/:id',
  requireAuth,
  validate(website.schemas.idParam, 'params'),
  validate(website.schemas.update),
  website.update
);
router.delete(
  '/websites/:id',
  requireAuth,
  validate(website.schemas.idParam, 'params'),
  website.remove
);

// Audits (compare ka route :id wale routes se pehle hona zaroori hai)
router.post('/audits', requireAuth, auditLimiter, validate(audit.schemas.create), audit.create);
router.get('/audits', requireAuth, validate(audit.schemas.list, 'query'), audit.list);
router.get('/audits/compare', requireAuth, validate(audit.schemas.compare, 'query'), audit.compare);
router.get('/audits/:id/status', requireAuth, validate(audit.schemas.idParam, 'params'), audit.status);
router.get('/audits/:id', requireAuth, validate(audit.schemas.idParam, 'params'), audit.getOne);

// Report chat
router.post(
  '/audits/:id/chat',
  requireAuth,
  chatLimiter,
  validate(audit.schemas.idParam, 'params'),
  validate(chat.schemas.chat),
  chat.chat
);

// PDF report
router.get(
  '/reports/:auditId/pdf',
  requireAuth,
  validate(Joi.object({ auditId: Joi.number().integer().positive().required() }), 'params'),
  report.pdf
);

export default router;

