import { Request, Response } from 'express';
import * as assetService from '../services/asset.service';

export async function list(req: Request, res: Response): Promise<void> {
    const { tenantId } = req.tenant!;
    const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string, 10) || 20));
    const offset = (page - 1) * limit;
    const { type, status } = req.query as Record<string, string | undefined>;

    const { data, total } = await assetService.listAssets(tenantId, offset, limit, type, status);
    res.json({ data, pagination: { total, page, limit, totalPages: Math.ceil(total / limit) } });
}

export async function getById(req: Request, res: Response): Promise<void> {
    const { tenantId } = req.tenant!;
    const id = req.params.id;
    if (typeof id !== 'string') {
        res.status(400).json({ error: 'invalid asset id' });
        return;
    }

    const asset = await assetService.getAsset(tenantId, id);
    if (!asset) {
        res.status(404).json({ error: 'asset not found' });
        return;
    }
    res.json(asset);
}

export async function create(req: Request, res: Response): Promise<void> {
    const { tenantId } = req.tenant!;
    const asset = await assetService.createAsset(tenantId, req.body);
    res.status(201).json(asset);
}

export async function update(req: Request, res: Response): Promise<void> {
    const { tenantId } = req.tenant!;
    const id = req.params.id;
    if (typeof id !== 'string') {
        res.status(400).json({ error: 'invalid asset id' });
        return;
    }

    const asset = await assetService.updateAsset(tenantId, id, req.body);
    if (!asset) {
        res.status(404).json({ error: 'asset not found' });
        return;
    }
    res.json(asset);
}

export async function remove(req: Request, res: Response): Promise<void> {
    const { tenantId } = req.tenant!;
    const id = req.params.id;
    if (typeof id !== 'string') {
        res.status(400).json({ error: 'invalid asset id' });
        return;
    }

    const deleted = await assetService.deleteAsset(tenantId, id);
    if (!deleted) {
        res.status(404).json({ error: 'asset not found' });
        return;
    }
    res.status(204).send();
}
