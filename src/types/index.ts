export interface Tenant {
    id: string;
    name: string;
    slug: string;
    created_at: string;
}

export interface User {
    id: string;
    tenant_id: string;
    name: string;
    email: string;
    role: 'admin' | 'editor' | 'viewer';
    created_at: string;
}

export interface Asset {
    _id: string;
    id: string;
    tenant_id: string;
    name: string;
    type: string;
    status: string;
    lat: number;
    lng: number;
    installed_at: string;
    [key: string]: unknown;
}

export type UserRole = 'admin' | 'editor' | 'viewer';

export interface TenantContext {
    tenantId: string;
    userId: string;
    role: UserRole;
}
