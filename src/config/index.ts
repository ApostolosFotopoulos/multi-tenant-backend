export const config = {
    port: parseInt(process.env.PORT || '3000', 10),
    pg: {
        host: process.env.PGHOST || 'localhost',
        port: parseInt(process.env.PGPORT || '5432', 10),
        user: process.env.PGUSER || 'postgres',
        password: process.env.PGPASSWORD || 'postgres',
        database: process.env.PGDATABASE || 'multitenant',
    },
    mongo: {
        uri: process.env.MONGO_URI || 'mongodb://localhost:27017/multitenant',
        db: process.env.MONGO_DB || 'multitenant',
    },
    redis: {
        uri: process.env.REDIS_URI || 'redis://localhost:6379',
    },
    cacheTtlMs: parseInt(process.env.CACHE_TTL_MS || '60000', 10),
    platformKey: process.env.PLATFORM_KEY || 'platkey-default',
};
