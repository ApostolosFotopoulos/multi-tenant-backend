import { ObjectId } from 'mongodb';
import { getDb } from '../db/mongo';
import { cache } from './cache';
import { ValidationError } from './errors';
import type { Asset } from '../types';

function buildFilter(tenantId: string, type?: string, status?: string): Record<string, unknown> {
    const filter: Record<string, unknown> = { tenant_id: tenantId };
    if (type) filter.type = type;
    if (status) filter.status = status;
    return filter;
}

export async function listAssets(
    tenantId: string,
    offset: number,
    limit: number,
    type?: string,
    status?: string,
): Promise<{ data: Asset[]; total: number }> {
    const filter = buildFilter(tenantId, type, status);
    const col = getDb().collection('assets');
    const [docs, total] = await Promise.all([
        col.find(filter).sort({ name: 1 }).skip(offset).limit(limit).toArray(),
        col.countDocuments(filter),
    ]);

    const data = docs as unknown as Asset[];
    return { data, total };
}

function parseObjectId(id: string): ObjectId {
    try {
        return new ObjectId(id);
    } catch {
        throw new ValidationError('invalid asset id');
    }
}

export async function getAsset(tenantId: string, id: string): Promise<Asset | null> {
    const objectId = parseObjectId(id);
    const col = getDb().collection('assets');
    const doc = await col.findOne({ _id: objectId, tenant_id: tenantId });
    if (!doc) return null;
    return doc as unknown as Asset;
}

export async function createAsset(tenantId: string, body: Record<string, unknown>): Promise<Asset> {
    if (!body.name || !body.type || !body.status) {
        throw new ValidationError('name, type, and status are required');
    }

    const col = getDb().collection('assets');
    const doc: Record<string, unknown> = {
        ...body,
        tenant_id: tenantId,
    };
    if (body.installed_at) {
        const d = new Date(body.installed_at as string);
        if (isNaN(d.getTime())) throw new ValidationError('invalid installed_at date');
        doc.installed_at = d;
    }
    const result = await col.insertOne(doc);
    const created = { ...doc, _id: result.insertedId } as unknown as Asset;
    await cache.incrementGeneration(tenantId);
    return created;
}

export async function updateAsset(
    tenantId: string,
    id: string,
    body: Record<string, unknown>,
): Promise<Asset | null> {
    const objectId = parseObjectId(id);
    const col = getDb().collection('assets');

    const existing = await col.findOne({ _id: objectId, tenant_id: tenantId });
    if (!existing) return null;

    const update = { ...body };
    delete update._id;
    delete update.tenant_id;
    if (update.installed_at) {
        const d = new Date(update.installed_at as string);
        if (isNaN(d.getTime())) throw new ValidationError('invalid installed_at date');
        update.installed_at = d;
    }

    await col.updateOne({ _id: objectId }, { $set: update });
    await cache.incrementGeneration(tenantId);
    const updated = await col.findOne({ _id: objectId });
    return updated as unknown as Asset;
}

export async function deleteAsset(tenantId: string, id: string): Promise<boolean> {
    const objectId = parseObjectId(id);
    const col = getDb().collection('assets');
    const result = await col.deleteOne({ _id: objectId, tenant_id: tenantId });
    if (result.deletedCount === 0) return false;
    await cache.incrementGeneration(tenantId);
    return true;
}
