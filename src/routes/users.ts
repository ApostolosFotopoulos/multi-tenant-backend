import { Router } from 'express';
import { authOrPlatform } from '../middleware/authOrPlatform';
import { requireRole } from '../middleware/role';
import * as userController from '../controllers/user.controller';

const router = Router();

router.use(authOrPlatform);

router.get('/', userController.list);
router.get('/:id', userController.getOne);
router.post('/', requireRole('admin'), userController.create);
router.put('/:id', requireRole('admin'), userController.update);
router.delete('/:id', requireRole('admin'), userController.remove);

export default router;
