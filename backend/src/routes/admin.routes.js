import { Router } from 'express';
import { requireAuth, requireAdmin } from '../middleware/auth.js';
import { validate } from '../middleware/validate.js';
import * as admin from '../controllers/admin/admin.controller.js';

const router = Router();
router.use(requireAuth, requireAdmin);

router.get('/stats', admin.stats);
router.get('/users', validate(admin.schemas.users, 'query'), admin.listUsers);
router.patch(
  '/users/:id',
  validate(admin.schemas.idParam, 'params'),
  validate(admin.schemas.block),
  admin.setBlocked
);
router.delete('/users/:id', validate(admin.schemas.idParam, 'params'), admin.removeUser);
router.get('/jobs', validate(admin.schemas.jobs, 'query'), admin.jobs);
router.get('/activity', admin.activity);

export default router;
