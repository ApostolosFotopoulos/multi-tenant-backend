import { Request, Response, NextFunction } from 'express';
import type { UserRole } from '../types';

export function requireRole(...roles: UserRole[]) {
    return (req: Request, res: Response, next: NextFunction): void => {
        if (req.isPlatform) {
            next();
            return;
        }
        if (!req.tenant) {
            res.status(401).json({ error: 'unauthenticated' });
            return;
        }
        if (!roles.includes(req.tenant.role)) {
            res.status(403).json({ error: 'insufficient permissions' });
            return;
        }
        next();
    };
}
