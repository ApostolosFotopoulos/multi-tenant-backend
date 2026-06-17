import { v4 as uuid } from 'uuid';
import { pool } from '../db/postgres';
import { NotFoundError, ConflictError, ValidationError, ForbiddenError } from './errors';
import type { User } from '../types';

export async function listUsers(
    tenantId: string | undefined,
    offset: number,
    limit: number,
    includeTenantId?: boolean,
): Promise<{ data: User[]; total: number }> {
    if (tenantId) {
        const [result, count] = await Promise.all([
            pool.query(
                'SELECT id, name, email, role, created_at FROM users WHERE tenant_id = $1 ORDER BY created_at OFFSET $2 LIMIT $3',
                [tenantId, offset, limit],
            ),
            pool.query('SELECT COUNT(*)::int AS total FROM users WHERE tenant_id = $1', [tenantId]),
        ]);
        return { data: result.rows, total: count.rows[0].total };
    }

    const cols = includeTenantId
        ? 'id, tenant_id, name, email, role, created_at'
        : 'id, name, email, role, created_at';
    const [result, count] = await Promise.all([
        pool.query(`SELECT ${cols} FROM users ORDER BY created_at OFFSET $1 LIMIT $2`, [
            offset,
            limit,
        ]),
        pool.query('SELECT COUNT(*)::int AS total FROM users'),
    ]);
    return { data: result.rows, total: count.rows[0].total };
}

export async function getUser(
    id: string,
    tenantId?: string,
    includeTenantId?: boolean,
): Promise<User> {
    if (tenantId) {
        const result = await pool.query(
            'SELECT id, name, email, role, created_at FROM users WHERE id = $1 AND tenant_id = $2',
            [id, tenantId],
        );
        if (result.rows.length === 0) throw new NotFoundError('user not found');
        return result.rows[0];
    }

    const cols = includeTenantId
        ? 'id, tenant_id, name, email, role, created_at'
        : 'id, name, email, role, created_at';
    const result = await pool.query(`SELECT ${cols} FROM users WHERE id = $1`, [id]);
    if (result.rows.length === 0) throw new NotFoundError('user not found');
    return result.rows[0];
}

export async function createUser(
    tenantId: string,
    name: string,
    email: string,
    role: string,
): Promise<User> {
    if (!name || !email || !role) {
        throw new ValidationError('name, email, and role are required');
    }
    if (!['admin', 'editor', 'viewer'].includes(role)) {
        throw new ValidationError('role must be admin, editor, or viewer');
    }

    const id = uuid();
    try {
        const result = await pool.query(
            'INSERT INTO users (id, tenant_id, name, email, role) VALUES ($1, $2, $3, $4, $5) RETURNING id, name, email, role, created_at',
            [id, tenantId, name, email, role],
        );
        return result.rows[0];
    } catch (err: unknown) {
        const e = err as { code?: string };
        if (e.code === '23505') {
            throw new ConflictError('email already exists in this tenant');
        }
        throw err;
    }
}

export async function updateUser(
    id: string,
    body: Partial<Pick<User, 'name' | 'email' | 'role'>>,
    tenantId?: string,
    includeTenantId?: boolean,
    currentUserId?: string,
): Promise<User> {
    if (tenantId) {
        const target = await pool.query('SELECT role FROM users WHERE id = $1 AND tenant_id = $2', [
            id,
            tenantId,
        ]);
        if (target.rows.length === 0) throw new NotFoundError('user not found');
        if (target.rows[0].role === 'admin' && currentUserId !== id)
            throw new ForbiddenError('admins cannot update other admins');
    }

    const name = body.name;
    const email = body.email;
    const role = body.role;

    const setClauses: string[] = [];
    const values: unknown[] = [];
    let idx = 1;

    if (name !== undefined) {
        setClauses.push(`name = $${idx++}`);
        values.push(name);
    }
    if (email !== undefined) {
        setClauses.push(`email = $${idx++}`);
        values.push(email);
    }
    if (role !== undefined) {
        if (!['admin', 'editor', 'viewer'].includes(role)) {
            throw new ValidationError('role must be admin, editor, or viewer');
        }
        setClauses.push(`role = $${idx++}`);
        values.push(role);
    }

    if (setClauses.length === 0) {
        throw new ValidationError('no fields to update');
    }

    const tenantClause = tenantId ? ` AND tenant_id = $${idx++}` : '';
    if (tenantId) values.push(tenantId);
    values.push(id);

    const returningCols = includeTenantId
        ? 'id, tenant_id, name, email, role, created_at'
        : 'id, name, email, role, created_at';

    try {
        const result = await pool.query(
            `UPDATE users SET ${setClauses.join(', ')} WHERE id = $${idx}${tenantClause} RETURNING ${returningCols}`,
            values,
        );
        if (result.rows.length === 0) throw new NotFoundError('user not found');
        return result.rows[0];
    } catch (err: unknown) {
        const e = err as { code?: string };
        if (e.code === '23505') {
            throw new ConflictError('email already exists in this tenant');
        }
        throw err;
    }
}

export async function deleteUser(
    id: string,
    tenantId?: string,
    currentUserId?: string,
): Promise<void> {
    if (tenantId) {
        const target = await pool.query('SELECT role FROM users WHERE id = $1 AND tenant_id = $2', [
            id,
            tenantId,
        ]);
        if (target.rows.length === 0) throw new NotFoundError('user not found');
        if (target.rows[0].role === 'admin' && currentUserId !== id)
            throw new ForbiddenError('admins cannot delete other admins');

        await pool.query('DELETE FROM users WHERE id = $1 AND tenant_id = $2', [id, tenantId]);
        return;
    }

    const result = await pool.query('DELETE FROM users WHERE id = $1 RETURNING id', [id]);
    if (result.rows.length === 0) throw new NotFoundError('user not found');
}
