import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import { requireRole } from '../middleware/role';
import * as assetController from '../controllers/asset.controller';

const router = Router();

router.use(authMiddleware);

router.get('/', assetController.list);
router.get('/:id', assetController.getById);
router.post('/', requireRole('admin', 'editor'), assetController.create);
router.put('/:id', requireRole('admin', 'editor'), assetController.update);
router.delete('/:id', requireRole('admin'), assetController.remove);

export default router;
