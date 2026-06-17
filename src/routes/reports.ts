import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import * as reportController from '../controllers/report.controller';

const router = Router();

router.use(authMiddleware);

router.get('/status-summary', reportController.statusSummary);
router.get('/type-summary', reportController.typeSummary);
router.get('/installation-timeline', reportController.installationTimeline);

export default router;
