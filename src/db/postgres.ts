import { Pool } from 'pg';
import { config } from '../config';
import fs from 'fs';
import path from 'path';

export const pool = new Pool(config.pg);

export async function seedPostgres(): Promise<void> {
    const raw = fs.readFileSync(path.join(__dirname, '../../data/tenants.seed.sql'), 'utf-8');

    await pool.query(raw).catch((err: unknown) => {
        const e = err as { code?: string; constraint?: string };
        if (e.code === '23505' && e.constraint === 'tenants_pkey') {
            console.log('[pg] already seeded, skipping');
            return;
        }
        throw err;
    });

    const { rows } = await pool.query('SELECT COUNT(*)::int AS cnt FROM tenants');
    console.log(`[pg] ${rows[0].cnt} tenants`);
}
