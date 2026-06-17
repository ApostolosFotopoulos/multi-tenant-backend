import { getDb } from '../db/mongo';
import { cache } from './cache';
import { ValidationError } from './errors';

export async function statusSummary(
    tenantId: string,
): Promise<{ status: string; count: number }[]> {
    const gen = await cache.getGeneration(tenantId);
    const cacheSub = `report:status-summary:gen:${gen}`;

    const cached = await cache.get<{ status: string; count: number }[]>(tenantId, cacheSub);
    if (cached) return cached;

    const col = getDb().collection('assets');
    const result = await col
        .aggregate([
            { $match: { tenant_id: tenantId } },
            { $group: { _id: '$status', count: { $sum: 1 } } },
            { $sort: { _id: 1 } },
        ])
        .toArray();

    const data = result.map((r) => ({ status: r._id, count: r.count }));
    await cache.set(tenantId, cacheSub, data);
    return data;
}

export async function typeSummary(tenantId: string): Promise<{ type: string; count: number }[]> {
    const gen = await cache.getGeneration(tenantId);
    const cacheSub = `report:type-summary:gen:${gen}`;

    const cached = await cache.get<{ type: string; count: number }[]>(tenantId, cacheSub);
    if (cached) return cached;

    const col = getDb().collection('assets');
    const result = await col
        .aggregate<{
            _id: string;
            count: number;
        }>([
            { $match: { tenant_id: tenantId } },
            { $group: { _id: '$type', count: { $sum: 1 } } },
            { $sort: { _id: 1 } },
        ])
        .toArray();

    const data = result.map((r) => ({ type: r._id, count: r.count }));
    await cache.set(tenantId, cacheSub, data);
    return data;
}

const bucketUnits = ['month', 'quarter', 'year'] as const;
type BucketUnit = (typeof bucketUnits)[number];

function isValidBucket(v: string): v is BucketUnit {
    return bucketUnits.includes(v as BucketUnit);
}

export async function installationTimeline(
    tenantId: string,
    bucket: string,
): Promise<{ period: string; count: number }[]> {
    if (!isValidBucket(bucket)) {
        throw new ValidationError(`invalid bucket, must be one of: ${bucketUnits.join(', ')}`);
    }

    const gen = await cache.getGeneration(tenantId);
    const cacheSub = `report:installation-timeline:${bucket}:gen:${gen}`;

    const cached = await cache.get<{ period: string; count: number }[]>(tenantId, cacheSub);
    if (cached) return cached;

    const col = getDb().collection('assets');
    const result = await col
        .aggregate<{ _id: string; count: number }>([
            { $match: { tenant_id: tenantId, installed_at: { $exists: true } } },
            {
                $group: {
                    _id: { $dateToString: { date: '$installed_at', format: bucketFormat(bucket) } },
                    count: { $sum: 1 },
                },
            },
            { $sort: { _id: 1 } },
        ])
        .toArray();

    const data = result.map((r) => ({ period: r._id, count: r.count }));
    await cache.set(tenantId, cacheSub, data);
    return data;
}

function bucketFormat(bucket: BucketUnit): string {
    switch (bucket) {
        case 'month':
            return '%Y-%m';
        case 'quarter':
            return '%Y-Q%q';
        case 'year':
            return '%Y';
    }
}
