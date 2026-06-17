/// <reference types="jest" />

jest.mock('../src/db/postgres', () => require('./mocks/postgres'));
jest.mock('../src/db/mongo', () => require('./mocks/mongo'));
jest.mock('../src/services/cache', () => require('./mocks/cache'));

import * as reportService from '../src/services/report.service';

const T1 = '11111111-1111-4111-8111-111111111111';

beforeAll(async () => {
  const { seedMongo } = await import('./mocks/mongo');
  await seedMongo();
});

test('statusSummary returns array of {status, count} objects', async () => {
  const result = await reportService.statusSummary(T1);
  expect(Array.isArray(result)).toBe(true);
  expect(result.length).toBeGreaterThan(0);
  for (const item of result) {
    expect(item).toHaveProperty('status');
    expect(item).toHaveProperty('count');
    expect(typeof item.status).toBe('string');
    expect(typeof item.count).toBe('number');
  }
});

test('typeSummary returns array of {type, count} objects', async () => {
  const result = await reportService.typeSummary(T1);
  expect(Array.isArray(result)).toBe(true);
  expect(result.length).toBeGreaterThan(0);
  for (const item of result) {
    expect(item).toHaveProperty('type');
    expect(item).toHaveProperty('count');
  }
});

test('installationTimeline returns valid bucket and rejects invalid', async () => {
  const result = await reportService.installationTimeline(T1, 'month');
  expect(Array.isArray(result)).toBe(true);
  await expect(reportService.installationTimeline(T1, 'decade' as any)).rejects.toThrow('invalid bucket');
});
