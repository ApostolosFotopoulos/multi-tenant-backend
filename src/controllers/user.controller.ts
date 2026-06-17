import { Request, Response } from 'express';
import * as userService from '../services/user.service';

export async function list(req: Request, res: Response): Promise<void> {
    const tenantId = req.isPlatform ? undefined : req.tenant!.tenantId;
    const page = Math.max(1, parseInt(req.query.page as string, 10) || 1);
    const limit = Math.min(100, Math.max(1, parseInt(req.query.limit as string, 10) || 20));
    const offset = (page - 1) * limit;

    const { data, total } = await userService.listUsers(tenantId, offset, limit, req.isPlatform);
    res.json({ data, pagination: { total, page, limit, totalPages: Math.ceil(total / limit) } });
}

export async function getOne(req: Request, res: Response): Promise<void> {
    const tenantId = req.isPlatform ? undefined : req.tenant!.tenantId;
    const user = await userService.getUser(req.params.id as string, tenantId, req.isPlatform);
    res.json(user);
}

export async function create(req: Request, res: Response): Promise<void> {
    const tenantId = req.isPlatform ? (req.body.tenant_id as string) : req.tenant!.tenantId;

    if (!tenantId) {
        res.status(400).json({ error: 'tenant_id is required' });
        return;
    }

    const { name, email, role } = req.body;
    const user = await userService.createUser(tenantId, name, email, role);
    res.status(201).json(user);
}

export async function update(req: Request, res: Response): Promise<void> {
    const tenantId = req.isPlatform ? undefined : req.tenant!.tenantId;
    const user = await userService.updateUser(
        req.params.id as string,
        req.body,
        tenantId,
        req.isPlatform,
        req.tenant?.userId,
    );
    res.json(user);
}

export async function remove(req: Request, res: Response): Promise<void> {
    const tenantId = req.isPlatform ? undefined : req.tenant!.tenantId;
    await userService.deleteUser(req.params.id as string, tenantId, req.tenant?.userId);
    res.status(204).send();
}
