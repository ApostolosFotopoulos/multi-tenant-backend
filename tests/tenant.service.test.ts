/// <reference types="jest" />

let uuidCounter = 1;
jest.mock('uuid', () => ({ v4: () => `00000000-0000-0000-0000-${String(uuidCounter++).padStart(12, '0')}` }));
jest.mock('../src/db/postgres', () => require('./mocks/postgres'));
jest.mock('../src/db/mongo', () => require('./mocks/mongo'));
jest.mock('../src/services/cache', () => require('./mocks/cache'));

import { pool } from '../src/db/postgres';
import { getDb } from '../src/db/mongo';
import * as tenantService from '../src/services/tenant.service';

const T1 = '11111111-1111-4111-8111-111111111111';
const T2 = '22222222-2222-4222-8222-222222222222';

beforeAll(async () => {
  const { seedMongo } = await import('./mocks/mongo');
  await seedMongo();
});

test('listTenants returns all tenants', async () => {
  const tenants = await tenantService.listTenants();
  expect(tenants.length).toBeGreaterThanOrEqual(2);
  expect(tenants.map((t: any) => t.id)).toContain(T1);
  expect(tenants.map((t: any) => t.id)).toContain(T2);
});

test('getTenant returns tenant by id and throws for non-existent', async () => {
  const tenant = await tenantService.getTenant(T1);
  expect(tenant.id).toBe(T1);
  await expect(tenantService.getTenant('00000000-0000-0000-0000-000000000000')).rejects.toThrow('not found');
});

test('createTenant creates with slug from name and rejects duplicates', async () => {
  const tenant = await tenantService.createTenant('My New Tenant');
  expect(tenant.name).toBe('My New Tenant');
  expect(tenant.slug).toBe('my-new-tenant');
  await expect(tenantService.createTenant('Duplicate Slug')).resolves.toBeDefined();
  await expect(tenantService.createTenant('Duplicate Slug')).rejects.toThrow('already exists');
});

test('deleteTenant cascades to users and assets', async () => {
  const newTenantId = '00000001-0000-0000-0000-000000000000';
  await pool.query('INSERT INTO tenants (id, name, slug) VALUES ($1, $2, $3)', [newTenantId, 'Delete Test', 'delete-test']);
  await pool.query('INSERT INTO users (id, tenant_id, name, email, role) VALUES ($1, $2, $3, $4, $5)', ['00000002-0000-0000-0000-000000000000', newTenantId, 'Del User', 'del@test.test', 'viewer']);
  await getDb().collection('assets').insertOne({ tenant_id: newTenantId, name: 'delete-me', type: 'sensor', status: 'ok', installed_at: new Date() });

  await tenantService.deleteTenant(newTenantId);

  const userCount = await pool.query('SELECT COUNT(*)::int AS cnt FROM users WHERE tenant_id = $1', [newTenantId]);
  expect(userCount.rows[0].cnt).toBe(0);
  const assetCount = await getDb().collection('assets').countDocuments({ tenant_id: newTenantId });
  expect(assetCount).toBe(0);

  await expect(tenantService.deleteTenant('00000000-0000-0000-0000-000000000000')).rejects.toThrow('not found');
});
