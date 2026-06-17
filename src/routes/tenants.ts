import { Router } from 'express';
import { requirePlatform } from '../middleware/platform';
import * as tenantController from '../controllers/tenant.controller';

const router = Router();

router.use(requirePlatform);

router.get('/', tenantController.list);
router.get('/:id', tenantController.getOne);
router.post('/', tenantController.create);
router.put('/:id', tenantController.update);
router.delete('/:id', tenantController.remove);

export default router;
