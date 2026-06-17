/// <reference types="jest" />

jest.mock('../src/db/postgres', () => require('./mocks/postgres'));
jest.mock('../src/db/mongo', () => require('./mocks/mongo'));
jest.mock('../src/services/cache', () => require('./mocks/cache'));

import * as assetService from '../src/services/asset.service';

const T1 = '11111111-1111-4111-8111-111111111111';
const T2 = '22222222-2222-4222-8222-222222222222';

beforeAll(async () => {
  const { seedMongo } = await import('./mocks/mongo');
  await seedMongo();
});

test('listAssets returns only assets belonging to the requesting tenant', async () => {
  const { data } = await assetService.listAssets(T1, 0, 1000);
  expect(data.length).toBeGreaterThan(0);
  for (const a of data) expect(a.tenant_id).toBe(T1);
});

test('getAsset returns null for asset from another tenant', async () => {
  const { data } = await assetService.listAssets(T1, 0, 1);
  const result = await assetService.getAsset(T2, data[0]._id.toString());
  expect(result).toBeNull();
});

test('createAsset scopes to the tenant and is not visible to another tenant', async () => {
  const asset = await assetService.createAsset(T1, { name: 'iso-test', type: 'sensor', status: 'ok' });
  expect(asset.tenant_id).toBe(T1);
  const fromT2 = await assetService.getAsset(T2, asset._id.toString());
  expect(fromT2).toBeNull();
});

test('updateAsset returns null when asset belongs to another tenant', async () => {
  const { data } = await assetService.listAssets(T1, 0, 1);
  const result = await assetService.updateAsset(T2, data[0]._id.toString(), { status: 'critical' });
  expect(result).toBeNull();
});

test('deleteAsset returns false for asset from another tenant', async () => {
  const asset = await assetService.createAsset(T1, { name: 'cross-del', type: 'sensor', status: 'ok' });
  const result = await assetService.deleteAsset(T2, asset._id.toString());
  expect(result).toBe(false);
});
