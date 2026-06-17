import { Request, Response, NextFunction } from 'express';
import { config } from '../config';

export function requirePlatform(req: Request, res: Response, next: NextFunction): void {
    const key = req.headers['x-platform-key'] as string | undefined;
    if (!key || key !== config.platformKey) {
        res.status(401).json({ error: 'invalid or missing platform key' });
        return;
    }
    next();
}
