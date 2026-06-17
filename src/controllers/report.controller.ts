import { Request, Response } from 'express';
import * as reportService from '../services/report.service';

export async function statusSummary(req: Request, res: Response): Promise<void> {
    const { tenantId } = req.tenant!;
    const result = await reportService.statusSummary(tenantId);
    res.json(result);
}

export async function typeSummary(req: Request, res: Response): Promise<void> {
    const { tenantId } = req.tenant!;
    const result = await reportService.typeSummary(tenantId);
    res.json(result);
}

export async function installationTimeline(req: Request, res: Response): Promise<void> {
    const { tenantId } = req.tenant!;
    const bucket = (req.query.bucket as string) || 'month';
    const result = await reportService.installationTimeline(tenantId, bucket);
    res.json(result);
}
