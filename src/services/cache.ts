import Redis from 'ioredis';
import { config } from '../config';

export const redis = new Redis(config.redis.uri);

const generationSub = 'generation';

export const cache = {
    async get<T>(tenantId: string, sub: string): Promise<T | null> {
        const raw = await redis.get(`${tenantId}:${sub}`);
        if (!raw) return null;
        return JSON.parse(raw) as T;
    },

    async set<T>(tenantId: string, sub: string, data: T, ttlMs?: number): Promise<void> {
        const ttl = ttlMs ?? config.cacheTtlMs;
        await redis.set(`${tenantId}:${sub}`, JSON.stringify(data), 'PX', ttl);
    },

    async invalidate(tenantId: string, sub?: string): Promise<void> {
        if (sub) {
            await redis.del(`${tenantId}:${sub}`);
        } else {
            const keys = await redis.keys(`${tenantId}:*`);
            if (keys.length > 0) await redis.del(...keys);
        }
    },

    async getGeneration(tenantId: string): Promise<number> {
        const raw = await redis.get(`${tenantId}:${generationSub}`);
        return raw ? parseInt(raw, 10) : 0;
    },

    async incrementGeneration(tenantId: string): Promise<number> {
        return redis.incr(`${tenantId}:${generationSub}`);
    },
};
