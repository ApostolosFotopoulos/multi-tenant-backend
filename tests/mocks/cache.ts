/// <reference types="jest" />

const store = new Map<string, string>();

export const redis = {
  ping: jest.fn().mockResolvedValue('PONG'),
  get: jest.fn().mockImplementation((k: string) => Promise.resolve(store.get(k) || null)),
  set: jest.fn().mockImplementation((k: string, v: string) => { store.set(k, v); return Promise.resolve(); }),
  del: jest.fn().mockImplementation((...ks: string[]) => { ks.forEach(k => store.delete(k)); return Promise.resolve(1); }),
  keys: jest.fn().mockImplementation((p: string) => {
    const re = new RegExp('^' + p.replace(/\*/g, '.*') + '$');
    return Promise.resolve(Array.from(store.keys()).filter(k => re.test(k)));
  }),
  incr: jest.fn().mockImplementation((k: string) => {
    const n = (parseInt(store.get(k) || '0', 10) || 0) + 1;
    store.set(k, String(n));
    return Promise.resolve(n);
  }),
  disconnect: jest.fn(),
};

export const cache = {
  get: jest.fn().mockImplementation(async <T>(tid: string, sub: string) => {
    const raw = store.get(`${tid}:${sub}`);
    return raw ? JSON.parse(raw) as T : null;
  }),
  set: jest.fn().mockImplementation(async <T>(tid: string, sub: string, data: T) => {
    store.set(`${tid}:${sub}`, JSON.stringify(data));
  }),
  invalidate: jest.fn().mockImplementation(async (tid: string, sub?: string) => {
    if (sub) store.delete(`${tid}:${sub}`);
    else for (const k of store.keys()) { if (k.startsWith(`${tid}:`)) store.delete(k); }
  }),
  getGeneration: jest.fn().mockImplementation(async (tid: string) => {
    const r = store.get(`${tid}:generation`);
    return r ? parseInt(r, 10) : 0;
  }),
  incrementGeneration: jest.fn().mockImplementation(async (tid: string) => {
    const n = (parseInt(store.get(`${tid}:generation`) || '0', 10) || 0) + 1;
    store.set(`${tid}:generation`, String(n));
    return n;
  }),
};
