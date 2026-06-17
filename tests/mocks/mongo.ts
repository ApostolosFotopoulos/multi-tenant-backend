/// <reference types="jest" />

import fs from 'fs';
import path from 'path';

let oidCounter = 1;
function oid(): string {
  const h = oidCounter.toString(16).padStart(24, '0');
  oidCounter++;
  return h;
}

function objVal(v: any): any {
  if (v && typeof v === 'object' && typeof v.toHexString === 'function') return v.toHexString();
  return v;
}

function matchFilter(doc: any, filter: any): boolean {
  for (const key of Object.keys(filter)) {
    const cond = filter[key];
    if (cond && typeof cond === 'object' && !Array.isArray(cond)) {
      if (typeof cond.toHexString === 'function') {
        if (doc[key] !== cond.toHexString()) return false;
      } else if ('$exists' in cond) {
        if (cond.$exists) { if (doc[key] == null) return false; }
        else { if (doc[key] != null) return false; }
      } else {
        if (doc[key] !== cond) return false;
      }
    } else {
      if (doc[key] !== objVal(cond)) return false;
    }
  }
  return true;
}

function evaluateExpr(expr: any, doc: any): any {
  if (typeof expr === 'string') {
    if (expr.startsWith('$')) return doc[expr.slice(1)];
    return expr;
  }
  if (expr && typeof expr === 'object') {
    if (expr.$dateToString) {
      const date = new Date(evaluateExpr(expr.$dateToString.date, doc));
      const fmt = expr.$dateToString.format;
      const y = date.getUTCFullYear().toString();
      const m = String(date.getUTCMonth() + 1).padStart(2, '0');
      const q = `Q${Math.ceil((date.getUTCMonth() + 1) / 3)}`;
      return fmt.replace('%Y', y).replace('%m', m).replace('%q', q);
    }
  }
  return expr;
}

class FakeCollection {
  docs: any[] = [];

  find(filter: any) {
    const matches = this.docs.filter(d => matchFilter(d, filter));
    let sorted = false, sorter: any = null, skipN = 0, limitN = 0;
    const cursor = {
      sort: (spec: any) => { sorted = true; sorter = spec; return cursor; },
      skip: (n: number) => { skipN = n; return cursor; },
      limit: (n: number) => { limitN = n; return cursor; },
      toArray: () => {
        let r = [...matches];
        if (sorted && sorter) {
          const k = Object.keys(sorter)[0];
          const d = sorter[k];
          r.sort((a, b) => { if (a[k] < b[k]) return -1 * d; if (a[k] > b[k]) return 1 * d; return 0; });
        }
        if (skipN) r = r.slice(skipN);
        if (limitN) r = r.slice(0, limitN);
        return Promise.resolve(r);
      },
    };
    return cursor;
  }

  findOne(filter: any) {
    const doc = this.docs.find(d => matchFilter(d, filter));
    return Promise.resolve(doc || null);
  }

  insertOne(doc: any) {
    const _id = doc._id || oid();
    const entry = { ...doc, _id };
    if (entry.installed_at && typeof entry.installed_at === 'string') entry.installed_at = new Date(entry.installed_at);
    this.docs.push(entry);
    return Promise.resolve({ insertedId: _id, acknowledged: true });
  }

  insertMany(docs: any[]) {
    for (const d of docs) {
      const _id = d._id || oid();
      this.docs.push({ ...d, _id });
    }
    return Promise.resolve({ insertedCount: docs.length, acknowledged: true });
  }

  updateOne(filter: any, update: any) {
    const idx = this.docs.findIndex(d => matchFilter(d, filter));
    if (idx < 0) return Promise.resolve({ matchedCount: 0, modifiedCount: 0 });
    const set = update.$set || {};
    for (const k of Object.keys(set)) this.docs[idx][k] = set[k];
    return Promise.resolve({ matchedCount: 1, modifiedCount: 1 });
  }

  deleteOne(filter: any) {
    const idx = this.docs.findIndex(d => matchFilter(d, filter));
    if (idx < 0) return Promise.resolve({ deletedCount: 0 });
    this.docs.splice(idx, 1);
    return Promise.resolve({ deletedCount: 1 });
  }

  deleteMany(filter: any) {
    const before = this.docs.length;
    this.docs = this.docs.filter(d => !matchFilter(d, filter));
    return Promise.resolve({ deletedCount: before - this.docs.length });
  }

  countDocuments(filter?: any) {
    if (!filter) return Promise.resolve(this.docs.length);
    return Promise.resolve(this.docs.filter(d => matchFilter(d, filter)).length);
  }

  aggregate(pipeline: any[]) {
    let result = [...this.docs];
    for (const stage of pipeline) {
      if (stage.$match) {
        result = result.filter(d => matchFilter(d, stage.$match));
      } else if (stage.$group) {
        const map = new Map<string, any>();
        for (const doc of result) {
          const keyVal = evaluateExpr(stage.$group._id, doc);
          const key = String(keyVal);
          if (!map.has(key)) map.set(key, { _id: keyVal });
          const grp = map.get(key)!;
          for (const [ak, av] of Object.entries(stage.$group)) {
            if (ak === '_id') continue;
            if (av && typeof av === 'object' && '$sum' in av) {
              grp[ak] = (grp[ak] || 0) + (av.$sum === 1 ? 1 : Number(evaluateExpr(av.$sum, doc)) || 0);
            }
          }
        }
        result = Array.from(map.values());
      } else if (stage.$sort) {
        const k = Object.keys(stage.$sort)[0];
        const d = stage.$sort[k];
        result.sort((a, b) => { if (a[k] < b[k]) return -1 * d; if (a[k] > b[k]) return 1 * d; return 0; });
      }
    }
    return { toArray: () => Promise.resolve(result) };
  }

  createIndex() { return Promise.resolve('index_created'); }
}

const assets = new FakeCollection();

export async function connectMongo(): Promise<void> {
  // no-op
}

export function getDb() {
  return {
    collection: jest.fn().mockImplementation((name: string) => {
      if (name === 'assets') return assets;
      throw new Error(`unexpected collection: ${name}`);
    }),
  };
}

export async function seedMongo(): Promise<void> {
  if (assets.docs.length > 0) return;
  const raw = fs.readFileSync(path.join(__dirname, '../../data/assets.seed.json'), 'utf-8');
  const docs = JSON.parse(raw);
  for (const d of docs) {
    assets.docs.push({
      ...d,
      _id: oid(),
      installed_at: new Date(d.installed_at),
    });
  }
}

export async function closeMongo(): Promise<void> {
  // no-op
}
