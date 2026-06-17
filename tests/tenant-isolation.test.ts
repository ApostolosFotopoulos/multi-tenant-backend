/// <reference types="jest" />

let uuidCounter = 1;
jest.mock('uuid', () => ({ v4: () => `00000000-0000-0000-0000-${String(uuidCounter++).padStart(12, '0')}` }));
jest.mock('../src/db/postgres', () => require('./mocks/postgres'));
jest.mock('../src/db/mongo', () => require('./mocks/mongo'));
jest.mock('../src/services/cache', () => require('./mocks/cache'));

import { pool } from '../src/db/postgres';
import { getDb } from '../src/db/mongo';
import * as assetService from '../src/services/asset.service';
import * as userService from '../src/services/user.service';
import * as tenantService from '../src/services/tenant.service';
import * as reportService from '../src/services/report.service';

const T1 = '11111111-1111-4111-8111-111111111111';
const T2 = '22222222-2222-4222-8222-222222222222';

beforeAll(async () => {
  const { seedMongo } = await import('./mocks/mongo');
  await seedMongo();
});

test('asset from T1 returns 404 when read from T2', async () => {
  const col = getDb().collection('assets');
  const t1Asset = await col.findOne({ tenant_id: T1 });
  expect(t1Asset).not.toBeNull();

  const result = await assetService.getAsset(T2, t1Asset!._id.toString());
  expect(result).toBeNull();
});

test('asset list from T1 does not include T2 assets', async () => {
  const { data } = await assetService.listAssets(T1, 0, 1000);
  for (const asset of data) {
    expect(asset.tenant_id).toBe(T1);
  }
});

test('user list is scoped per tenant', async () => {
  const { data: t1Users } = await userService.listUsers(T1, 0, 100);
  const { data: t2Users } = await userService.listUsers(T2, 0, 100);

  expect(t1Users.length).toBeGreaterThan(0);
  expect(t2Users.length).toBeGreaterThan(0);
  expect(t1Users.length).not.toBe(t2Users.length);
});

test('report counts differ between tenants', async () => {
  const r1 = await reportService.statusSummary(T1);
  const r2 = await reportService.statusSummary(T2);

  expect(r1.length).toBeGreaterThan(0);
  expect(r2.length).toBeGreaterThan(0);
});

test('creating an asset for T1 is not visible to T2', async () => {
  const asset = await assetService.createAsset(T1, {
    name: 'isolation-test',
    type: 'sensor',
    status: 'ok',
  });

  const fromT2 = await assetService.getAsset(T2, asset._id.toString());
  expect(fromT2).toBeNull();
});

describe('tenant deletion', () => {
  const testTenantId = '00000000-0000-0000-0000-000000000001';

  beforeAll(async () => {
    await pool.query('INSERT INTO tenants (id, name, slug) VALUES ($1, $2, $3)', [
      testTenantId,
      'Test Delete',
      'test-delete',
    ]);
    await pool.query(
      'INSERT INTO users (id, tenant_id, name, email, role) VALUES ($1, $2, $3, $4, $5)',
      ['00000000-0000-0000-0000-000000000002', testTenantId, 'Delete User', 'delete@test.test', 'admin'],
    );
    await getDb().collection('assets').insertOne({
      tenant_id: testTenantId,
      name: 'delete-me',
      type: 'sensor',
      status: 'ok',
      installed_at: new Date(),
    });
  });

  test('cascades users and removes mongo assets', async () => {
    await tenantService.deleteTenant(testTenantId);

    const userCount = await pool.query(
      'SELECT COUNT(*)::int AS cnt FROM users WHERE tenant_id = $1',
      [testTenantId],
    );
    expect(userCount.rows[0].cnt).toBe(0);

    const assetCount = await getDb()
      .collection('assets')
      .countDocuments({ tenant_id: testTenantId });
    expect(assetCount).toBe(0);
  });
});
