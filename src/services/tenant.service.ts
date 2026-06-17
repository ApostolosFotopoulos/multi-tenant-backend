import { v4 as uuid } from 'uuid';
import { pool } from '../db/postgres';
import { getDb } from '../db/mongo';
import { NotFoundError, ConflictError } from './errors';
import type { Tenant } from '../types';

export async function listTenants(): Promise<Tenant[]> {
    const result = await pool.query(
        'SELECT id, name, slug, created_at FROM tenants ORDER BY created_at',
    );
    return result.rows;
}

export async function getTenant(id: string): Promise<Tenant> {
    const result = await pool.query(
        'SELECT id, name, slug, created_at FROM tenants WHERE id = $1',
        [id],
    );
    if (result.rows.length === 0) throw new NotFoundError('tenant not found');
    return result.rows[0];
}

export async function createTenant(name: string): Promise<Tenant> {
    const id = uuid();
    const slug = name
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9-]/g, '');

    try {
        const result = await pool.query(
            'INSERT INTO tenants (id, name, slug) VALUES ($1, $2, $3) RETURNING id, name, slug, created_at',
            [id, name, slug],
        );
        return result.rows[0];
    } catch (err: unknown) {
        const e = err as { code?: string };
        if (e.code === '23505') {
            throw new ConflictError('tenant slug already exists');
        }
        throw err;
    }
}

export async function updateTenant(id: string, name: string): Promise<Tenant> {
    const slug = name
        .toLowerCase()
        .replace(/\s+/g, '-')
        .replace(/[^a-z0-9-]/g, '');

    try {
        const result = await pool.query(
            'UPDATE tenants SET name = $1, slug = $2 WHERE id = $3 RETURNING id, name, slug, created_at',
            [name, slug, id],
        );
        if (result.rows.length === 0) throw new NotFoundError('tenant not found');
        return result.rows[0];
    } catch (err: unknown) {
        const e = err as { code?: string };
        if (e.code === '23505') {
            throw new ConflictError('tenant slug already exists');
        }
        throw err;
    }
}

export async function deleteTenant(id: string): Promise<void> {
    const result = await pool.query('DELETE FROM tenants WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) throw new NotFoundError('tenant not found');

    await getDb().collection('assets').deleteMany({ tenant_id: id });
}
