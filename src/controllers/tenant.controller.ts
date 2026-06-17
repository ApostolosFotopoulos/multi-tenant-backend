import { Request, Response } from 'express';
import * as tenantService from '../services/tenant.service';

export async function list(_req: Request, res: Response): Promise<void> {
    const data = await tenantService.listTenants();
    res.json({ data });
}

export async function getOne(req: Request, res: Response): Promise<void> {
    const tenant = await tenantService.getTenant(req.params.id as string);
    res.json(tenant);
}

export async function create(req: Request, res: Response): Promise<void> {
    const { name } = req.body;
    if (!name || typeof name !== 'string') {
        res.status(400).json({ error: 'name is required' });
        return;
    }

    const tenant = await tenantService.createTenant(name);
    res.status(201).json(tenant);
}

export async function update(req: Request, res: Response): Promise<void> {
    const { name } = req.body;
    if (!name || typeof name !== 'string') {
        res.status(400).json({ error: 'name is required' });
        return;
    }

    const tenant = await tenantService.updateTenant(req.params.id as string, name);
    res.json(tenant);
}

export async function remove(req: Request, res: Response): Promise<void> {
    await tenantService.deleteTenant(req.params.id as string);
    res.status(204).send();
}
