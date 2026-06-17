# Multi-Tenant Asset Service

A backend service for managing assets across independent organizations (tenants). Built with Node.js/Express + TypeScript, using PostgreSQL for relational data and MongoDB for flexible asset documents.

## Architecture

### Store split

| Store | Data | Why |
|-------|------|-----|
| **PostgreSQL** | `tenants`, `users`, `roles` | Rigid schema with FK constraints, unique emails per tenant, role CHECK constraint. Relational integrity matters here. |
| **MongoDB** | `assets` | Schema varies per tenant — Tenant 1 adds `material`/`diameter_mm`, Tenant 2 adds `model`/`telemetry` (nested), Tenant 3 adds `ward`/`inspections` (array). A document store absorbs this without migrations or sparse columns. |

### Auth

Simple bearer token in `userId:tenantId` format. The `authMiddleware` validates it against Postgres and attaches a `TenantContext` to every request.

### Tenant isolation

Every query in both stores is scoped by `tenant_id`. Cross-tenant reads return 404 (not 403), avoiding information leaks about other tenants' assets.

### Caching

Redis-backed cache with per-tenant key namespacing. Asset list and report endpoints are cached (default 60s TTL, configurable via `CACHE_TTL_MS`). Cache is invalidated on asset writes.

## Quick start

```bash
docker compose up --build
```

Starts PostgreSQL, MongoDB, Redis, and the API on `http://localhost:3000`.

Seed data is loaded automatically on first run:
- **3 tenants**: Northwind Utilities, Beacon Sensors, Civic Works
- **11 users** across those tenants (admin/editor/viewer roles)
- **~300 assets** (~100 per tenant) with tenant-specific extra fields

## API

All endpoints except `/health` require `Authorization: Bearer <userId>:<tenantId>`.

| Method | Path | Role | Description |
|--------|------|------|-------------|
| GET | `/health` | — | Health check |
| GET | `/tenants` | admin | List tenants |
| POST | `/tenants` | admin | Onboard a new tenant |
| GET | `/users` | any | List users (tenant-scoped) |
| POST | `/users` | admin | Create user |
| GET | `/assets` | any | List assets (filterable by `type`, `status`) |
| GET | `/assets/:id` | any | Get asset |
| POST | `/assets` | admin/editor | Create asset |
| PUT | `/assets/:id` | admin/editor | Update asset |
| DELETE | `/assets/:id` | admin | Delete asset |
| GET | `/reports/status-summary` | any | Cross-store: tenant metadata + asset counts by status |

### Pagination

List endpoints accept `offset` (default 0) and `limit` (default 20, max 100).

## Postman

Import `postman/collection.json` and `postman/environment.json`. The environment is pre-configured with an admin token for Tenant 1 (Northwind Utilities).

Other tokens for testing:
- **Tenant 1 admin**: `bdd640fb-0667-4ad1-9c80-317fa3b1799d:11111111-1111-4111-8111-111111111111`
- **Tenant 1 editor**: `23b8c1e9-3924-46de-beb1-3b9046685257:11111111-1111-4111-8111-111111111111`
- **Tenant 1 viewer**: `972a8469-1641-4f82-8b9d-2434e465e150:11111111-1111-4111-8111-111111111111`
- **Tenant 2 admin**: `17fc695a-07a0-4a6e-8822-e8f36c031199:22222222-2222-4222-8222-222222222222`

## Example requests

```bash
# List assets (tenant 1, filtered to valves)
curl "http://localhost:3000/assets?type=valve&limit=5" \
  -H "Authorization: Bearer bdd640fb-0667-4ad1-9c80-317fa3b1799d:11111111-1111-4111-8111-111111111111"

# Cross-store report
curl "http://localhost:3000/reports/status-summary" \
  -H "Authorization: Bearer bdd640fb-0667-4ad1-9c80-317fa3b1799d:11111111-1111-4111-8111-111111111111"

# Create asset (editor role)
curl -X POST "http://localhost:3000/assets" \
  -H "Authorization: Bearer 23b8c1e9-3924-46de-beb1-3b9046685257:11111111-1111-4111-8111-111111111111" \
  -H "Content-Type: application/json" \
  -d '{"name":"NWU-P-100","type":"pipe","status":"ok","material":"steel","diameter_mm":200}'
```

## Env vars

| Variable | Default | Description |
|----------|---------|-------------|
| `PORT` | `3000` | API port |
| `PGHOST` | `localhost` | PostgreSQL host |
| `PGPORT` | `5432` | PostgreSQL port |
| `PGUSER` | `postgres` | PostgreSQL user |
| `PGPASSWORD` | `postgres` | PostgreSQL password |
| `PGDATABASE` | `multitenant` | PostgreSQL database |
| `MONGO_URI` | `mongodb://localhost:27017/multitenant` | MongoDB connection string |
| `REDIS_URI` | `redis://localhost:6379` | Redis connection string |
| `CACHE_TTL_MS` | `60000` | Cache TTL in milliseconds |
