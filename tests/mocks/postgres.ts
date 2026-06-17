/// <reference types="jest" />

const tenants: any[] = [
  { id: '11111111-1111-4111-8111-111111111111', name: 'Northwind Utilities', slug: 'northwind-utilities', created_at: new Date('2024-01-15T10:00:00Z') },
  { id: '22222222-2222-4222-8222-222222222222', name: 'Beacon Sensors', slug: 'beacon-sensors', created_at: new Date('2024-03-22T09:30:00Z') },
  { id: '33333333-3333-4333-8333-333333333333', name: 'Civic Works', slug: 'civic-works', created_at: new Date('2024-06-10T14:15:00Z') },
];

const users: any[] = [
  { id: 'bdd640fb-0667-4ad1-9c80-317fa3b1799d', tenant_id: '11111111-1111-4111-8111-111111111111', name: 'Amelia Chen',   email: 'amelia@northwind.test', role: 'admin', created_at: new Date('2024-01-15T10:00:00Z') },
  { id: '23b8c1e9-3924-46de-beb1-3b9046685257', tenant_id: '11111111-1111-4111-8111-111111111111', name: 'Sam Patel',    email: 'sam@northwind.test',    role: 'editor', created_at: new Date('2024-01-15T10:00:00Z') },
  { id: 'bd9c66b3-ad3c-4d6d-9a3d-1fa7bc8960a9', tenant_id: '11111111-1111-4111-8111-111111111111', name: 'Priya Iyer',   email: 'priya@northwind.test',  role: 'editor', created_at: new Date('2024-01-15T10:00:00Z') },
  { id: '972a8469-1641-4f82-8b9d-2434e465e150', tenant_id: '11111111-1111-4111-8111-111111111111', name: 'Declan Murphy',email: 'declan@northwind.test', role: 'viewer', created_at: new Date('2024-01-15T10:00:00Z') },
  { id: '17fc695a-07a0-4a6e-8822-e8f36c031199', tenant_id: '22222222-2222-4222-8222-222222222222', name: 'Cora Reyes',   email: 'cora@beacon.test',      role: 'admin', created_at: new Date('2024-03-22T09:30:00Z') },
  { id: '9a1de644-815e-46d1-bb8f-aa1837f8a88b', tenant_id: '22222222-2222-4222-8222-222222222222', name: 'Felix Tanaka', email: 'felix@beacon.test',     role: 'editor', created_at: new Date('2024-03-22T09:30:00Z') },
  { id: 'b74d0fb1-32e7-4629-8fad-c1a606cb0fb3', tenant_id: '22222222-2222-4222-8222-222222222222', name: 'Ines Costa',   email: 'ines@beacon.test',      role: 'viewer', created_at: new Date('2024-03-22T09:30:00Z') },
  { id: '6b65a6a4-8b81-48f6-b38a-088ca65ed389', tenant_id: '33333333-3333-4333-8333-333333333333', name: 'Eli Brown',    email: 'eli@civicworks.test',   role: 'admin', created_at: new Date('2024-06-10T14:15:00Z') },
  { id: '47378190-96da-4dac-b2ff-5d2a386ecbe0', tenant_id: '33333333-3333-4333-8333-333333333333', name: 'Rosa Hidalgo', email: 'rosa@civicworks.test',  role: 'editor', created_at: new Date('2024-06-10T14:15:00Z') },
  { id: 'c241330b-01a9-471f-9e8a-774bcf36d58b', tenant_id: '33333333-3333-4333-8333-333333333333', name: 'Kalani Wong',  email: 'kalani@civicworks.test', role: 'editor', created_at: new Date('2024-06-10T14:15:00Z') },
  { id: '6c307511-b2b9-437a-a8df-6ec4ce4a2bbd', tenant_id: '33333333-3333-4333-8333-333333333333', name: 'Vance Okafor', email: 'vance@civicworks.test', role: 'viewer', created_at: new Date('2024-06-10T14:15:00Z') },
];

function norm(sql: string): string {
  return sql.replace(/\s+/g, ' ').trim();
}

export const pool = {
  query: jest.fn().mockImplementation((text: string, params?: any[]) => {
    const sql = norm(text);

    if (sql.startsWith('CREATE') || sql.startsWith('BEGIN') || sql.startsWith('COMMIT') || sql.startsWith('--')) {
      return { rows: [] };
    }

    // ── TENANTS ──

    if (sql === 'SELECT id, name, slug, created_at FROM tenants ORDER BY created_at') {
      return { rows: [...tenants] };
    }

    if (sql === 'SELECT id, name, slug, created_at FROM tenants WHERE id = $1') {
      return { rows: tenants.filter(t => t.id === params![0]) };
    }

    if (sql.includes('SELECT COUNT(*)::int AS cnt FROM tenants')) {
      return { rows: [{ cnt: tenants.length }] };
    }

    if (sql.startsWith('INSERT INTO tenants') && !sql.includes('RETURNING')) {
      if (params && params.length) {
        tenants.push({ id: params[0], name: params[1], slug: params[2], created_at: new Date() });
      }
      return { rows: [] };
    }

    if (sql.startsWith('INSERT INTO tenants') && sql.includes('RETURNING')) {
      const dup = tenants.find(t => t.slug === params![2]);
      if (dup) { const e = new Error('duplicate key'); (e as any).code = '23505'; throw e; }
      const t = { id: params![0], name: params![1], slug: params![2], created_at: new Date() };
      tenants.push(t);
      return { rows: [t] };
    }

    if (sql.startsWith('UPDATE tenants SET') && sql.includes('WHERE id = $3')) {
      const idx = tenants.findIndex(t => t.id === params![2]);
      if (idx >= 0) { tenants[idx].name = params![0]; tenants[idx].slug = params![1]; return { rows: [tenants[idx]] }; }
      return { rows: [] };
    }

    if (sql.startsWith('DELETE FROM tenants') && sql.includes('RETURNING id') && sql.includes('WHERE id = $1')) {
      const idx = tenants.findIndex(t => t.id === params![0]);
      if (idx < 0) return { rows: [] };
      const tid = tenants[idx].id;
      for (let i = users.length - 1; i >= 0; i--) { if (users[i].tenant_id === tid) users.splice(i, 1); }
      tenants.splice(idx, 1);
      return { rows: [{ id: tid }] };
    }

    // ── USERS ──

    if (sql.includes('SELECT COUNT(*)::int AS cnt FROM users WHERE tenant_id = $1')) {
      return { rows: [{ cnt: users.filter(u => u.tenant_id === params![0]).length }] };
    }

    if (sql.includes('SELECT COUNT(*)::int AS total FROM users WHERE tenant_id = $1')) {
      return { rows: [{ total: users.filter(u => u.tenant_id === params![0]).length }] };
    }

    if (norm(text) === 'SELECT COUNT(*)::int AS total FROM users') {
      return { rows: [{ total: users.length }] };
    }

    if (sql.includes('tenant_id = $1') && sql.includes('ORDER BY created_at OFFSET $2 LIMIT $3')) {
      const filtered = users.filter(u => u.tenant_id === params![0]).sort((a, b) => a.created_at.getTime() - b.created_at.getTime());
      return { rows: filtered.slice(params![1], params![1] + params![2]) };
    }

    if (sql.includes('ORDER BY created_at OFFSET $1 LIMIT $2') && !sql.includes('WHERE')) {
      const sorted = [...users].sort((a, b) => a.created_at.getTime() - b.created_at.getTime());
      return { rows: sorted.slice(params![0], params![0] + params![1]) };
    }

    if (sql.includes('WHERE id = $1 AND tenant_id = $2') && !sql.includes('DELETE') && !sql.includes('UPDATE')) {
      return { rows: users.filter(u => u.id === params![0] && u.tenant_id === params![1]) };
    }

    if (sql.includes('SELECT id, name, email, role, created_at FROM users WHERE id = $1') && !sql.includes('tenant_id')) {
      return { rows: users.filter(u => u.id === params![0]) };
    }

    if (sql.startsWith('INSERT INTO users') && !sql.includes('RETURNING')) {
      if (params && params.length) {
        users.push({ id: params[0], tenant_id: params[1], name: params[2], email: params[3], role: params[4], created_at: new Date() });
      }
      return { rows: [] };
    }

    if (sql.startsWith('INSERT INTO users') && sql.includes('RETURNING')) {
      const dup = users.find(u => u.tenant_id === params![1] && u.email === params![3]);
      if (dup) { const e = new Error('duplicate key'); (e as any).code = '23505'; throw e; }
      const u = { id: params![0], tenant_id: params![1], name: params![2], email: params![3], role: params![4], created_at: new Date() };
      users.push(u);
      return { rows: [u] };
    }

    if (sql.startsWith('UPDATE users SET') && (sql.includes('RETURNING id, name, email, role, created_at') || sql.includes('RETURNING id, tenant_id, name, email, role, created_at'))) {
      const hasTenant = sql.includes(' AND tenant_id = $');
      const id = params![params!.length - 1];
      const tid = hasTenant ? params![params!.length - 2] : undefined;
      const idx = users.findIndex(u => u.id === id && (tid ? u.tenant_id === tid : true));
      if (idx < 0) return { rows: [] };
      const match = sql.match(/SET (.+?) WHERE/i);
      if (match) {
        const fields = match[1].split(',').map(s => s.trim().split(' = ')[0]);
        for (let i = 0; i < fields.length; i++) users[idx][fields[i]] = params![i];
      }
      return { rows: [users[idx]] };
    }

    // ── SELECT role (deleteUser / updateUser guard) ──
    if (sql.includes('SELECT role FROM users WHERE id = $1 AND tenant_id = $2') && !sql.includes('RETURNING')) {
      return { rows: users.filter(u => u.id === params![0] && u.tenant_id === params![1]) };
    }

    // ── DELETE FROM users (with or without RETURNING, tenant-scoped) ──
    if ((sql.startsWith('DELETE FROM users') && sql.includes('tenant_id = $2'))) {
      const idx = users.findIndex(u => u.id === params![0] && u.tenant_id === params![1]);
      if (idx < 0) return { rows: [] };
      users.splice(idx, 1);
      return { rows: [{ id: params![0] }] };
    }

    // ── DELETE FROM users (unscoped) ──
    if (sql.startsWith('DELETE FROM users') && sql.includes('RETURNING id') && !sql.includes('tenant_id')) {
      const idx = users.findIndex(u => u.id === params![0]);
      if (idx < 0) return { rows: [] };
      users.splice(idx, 1);
      return { rows: [{ id: params![0] }] };
    }

    return { rows: [] };
  }),
  end: jest.fn().mockResolvedValue(undefined),
};

export const seedPostgres = jest.fn().mockResolvedValue(undefined);
