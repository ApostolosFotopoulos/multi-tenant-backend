import { Request, Response, NextFunction } from 'express';
import { pool } from '../db/postgres';
import type { TenantContext, UserRole } from '../types';

declare global {
    namespace Express {
        interface Request {
            tenant?: TenantContext;
            isPlatform?: boolean;
        }
    }
}

export async function authMiddleware(
    req: Request,
    res: Response,
    next: NextFunction,
): Promise<void> {
    const header = req.headers.authorization;
    if (!header || !header.startsWith('Bearer ')) {
        res.status(401).json({ error: 'missing or invalid authorization header' });
        return;
    }

    const token = header.slice(7);
    const parts = token.split(':');
    if (parts.length !== 2) {
        res.status(401).json({ error: 'invalid token format' });
        return;
    }
    const [userId, tenantId] = parts;

    const result = await pool.query(
        'SELECT id, tenant_id, role FROM users WHERE id = $1 AND tenant_id = $2',
        [userId, tenantId],
    );

    if (result.rows.length === 0) {
        res.status(401).json({ error: 'invalid credentials' });
        return;
    }

    const user = result.rows[0];
    req.tenant = {
        tenantId: user.tenant_id,
        userId: user.id,
        role: user.role as UserRole,
    };

    next();
}
