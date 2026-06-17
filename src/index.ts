import express, { type Request, type Response, type NextFunction } from 'express';
import { config } from './config';
import { pool, seedPostgres } from './db/postgres';
import { connectMongo, seedMongo, closeMongo } from './db/mongo';
import { redis } from './services/cache';
import { AppError } from './services/errors';
import tenantRoutes from './routes/tenants';
import userRoutes from './routes/users';
import assetRoutes from './routes/assets';
import reportRoutes from './routes/reports';

async function main() {
    await redis.ping();
    console.log('[redis] connected');
    await seedPostgres();
    await connectMongo();
    await seedMongo();

    const app = express();
    app.use(express.json({ limit: '1mb' }));

    app.use((req, res, next) => {
        const start = Date.now();
        res.on('finish', () => {
            console.log(`${req.method} ${req.path} ${res.statusCode} ${Date.now() - start}ms`);
        });
        next();
    });

    app.get('/health', (_req, res) => res.json({ ok: true }));
    app.use('/tenants', tenantRoutes);
    app.use('/users', userRoutes);
    app.use('/assets', assetRoutes);
    app.use('/reports', reportRoutes);

    app.use((err: Error, _req: Request, res: Response, _next: NextFunction) => {
        if (err instanceof AppError) {
            res.status(err.statusCode).json({ error: err.message });
            return;
        }
        console.error(err);
        res.status(500).json({ error: 'internal server error' });
    });

    const server = app.listen(config.port, () => {
        console.log(`[server] listening on :${config.port}`);
    });

    const shutdown = async () => {
        console.log('\n[server] shutting down...');
        server.close();
        await pool.end();
        await closeMongo();
        redis.disconnect();
        process.exit(0);
    };
    process.on('SIGINT', shutdown);
    process.on('SIGTERM', shutdown);
}

main().catch((err) => {
    console.error('fatal error', err);
    process.exit(1);
});
