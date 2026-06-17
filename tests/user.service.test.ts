/// <reference types="jest" />

let uuidCounter = 1;
jest.mock('uuid', () => ({ v4: () => `00000000-0000-0000-0000-${String(uuidCounter++).padStart(12, '0')}` }));
jest.mock('../src/db/postgres', () => require('./mocks/postgres'));
jest.mock('../src/db/mongo', () => require('./mocks/mongo'));
jest.mock('../src/services/cache', () => require('./mocks/cache'));

import * as userService from '../src/services/user.service';

const T1 = '11111111-1111-4111-8111-111111111111';
const T2 = '22222222-2222-4222-8222-222222222222';

test('listUsers scopes results to the tenant', async () => {
  const { data: t1 } = await userService.listUsers(T1, 0, 100);
  const { data: t2 } = await userService.listUsers(T2, 0, 100);
  expect(t1.length).toBeGreaterThan(0);
  expect(t2.length).toBeGreaterThan(0);
  expect(t1.length).not.toBe(t2.length);
});

test('getUser throws not found when user belongs to another tenant', async () => {
  const { data } = await userService.listUsers(T1, 0, 1);
  await expect(userService.getUser(data[0].id, T2)).rejects.toThrow('not found');
});

test('createUser rejects duplicate email within tenant but allows across tenants', async () => {
  await userService.createUser(T1, 'A', 'dup@test.test', 'editor');
  await expect(userService.createUser(T1, 'B', 'dup@test.test', 'viewer')).rejects.toThrow('email already exists');
  const user = await userService.createUser(T2, 'C', 'dup@test.test', 'viewer');
  expect(user.email).toBe('dup@test.test');
  expect(user.tenant_id).toBe(T2);
});

test('updateUser scopes to tenant and blocks other admin updates', async () => {
  const user = await userService.createUser(T1, 'Update Me', 'update@test.test', 'viewer');
  await expect(userService.updateUser(user.id, { name: 'nope' }, T2)).rejects.toThrow('not found');
  const admin = await userService.createUser(T1, 'Admin', 'admin@test.test', 'admin');
  await expect(userService.updateUser(admin.id, { name: 'Hacked' }, T1, false, 'other-admin-id')).rejects.toThrow('admins cannot update other admins');
});

test('admin can update their own account', async () => {
  const admin = await userService.createUser(T1, 'SelfUpdate', 'self-update@test.test', 'admin');
  const updated = await userService.updateUser(admin.id, { name: 'Self Updated' }, T1, false, admin.id);
  expect(updated.name).toBe('Self Updated');
});

test('deleteUser enforces tenant isolation and blocks other admin deletion', async () => {
  const user = await userService.createUser(T1, 'Delete Me', 'delete@test.test', 'viewer');
  await expect(userService.deleteUser(user.id, T2)).rejects.toThrow('not found');
  const admin = await userService.createUser(T1, 'AdminDel', 'admin-del@test.test', 'admin');
  await expect(userService.deleteUser(admin.id, T1, 'other-admin-id')).rejects.toThrow('admins cannot delete other admins');
});

test('admin can delete their own account', async () => {
  const admin = await userService.createUser(T1, 'SelfDelete', 'self-delete@test.test', 'admin');
  await userService.deleteUser(admin.id, T1, admin.id);
  await expect(userService.getUser(admin.id, T1)).rejects.toThrow('not found');
});
