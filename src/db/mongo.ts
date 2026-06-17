import { MongoClient, Db } from 'mongodb';
import { config } from '../config';
import fs from 'fs';
import path from 'path';

const assetSchema = {
    $jsonSchema: {
        bsonType: 'object',
        required: ['name', 'type', 'status', 'tenant_id'],
        properties: {
            name: { bsonType: 'string' },
            type: { bsonType: 'string' },
            status: { bsonType: 'string' },
            tenant_id: { bsonType: 'string' },
            lat: { bsonType: 'number' },
            lng: { bsonType: 'number' },
            installed_at: { bsonType: 'date' },
        },
        additionalProperties: true,
    },
};

let client: MongoClient;
let db: Db;

export async function connectMongo(): Promise<Db> {
    client = new MongoClient(config.mongo.uri);
    await client.connect();
    db = client.db(config.mongo.db);
    console.log('[mongo] connected');
    return db;
}

export function getDb(): Db {
    return db;
}

export async function seedMongo(): Promise<void> {
    const assets = JSON.parse(
        fs.readFileSync(path.join(__dirname, '../../data/assets.seed.json'), 'utf-8'),
    );

    const col = db.collection('assets');
    const count = await col.countDocuments();
    if (count === 0) {
        const docs = assets.map((a: Record<string, unknown>) => ({
            ...a,
            installed_at: new Date(a.installed_at as string),
        }));

        const result = await col.insertMany(docs);
        console.log(`[mongo] seeded ${result.insertedCount} assets`);

        await col.createIndex({ tenant_id: 1, type: 1 });
        await col.createIndex({ tenant_id: 1, status: 1 });
        await col.createIndex({ tenant_id: 1, type: 1, status: 1 });
    } else {
        console.log(`[mongo] already has ${count} assets, skipping seed`);
    }

    await applySchema();
}

async function applySchema(): Promise<void> {
    try {
        await db.command({
            collMod: 'assets',
            validator: assetSchema,
            validationLevel: 'strict',
            validationAction: 'error',
        });
        console.log('[mongo] schema validation applied');
    } catch {
        await db.createCollection('assets', {
            validator: assetSchema,
            validationLevel: 'strict',
            validationAction: 'error',
        });
        console.log('[mongo] collection created with schema validation');
    }
}

export async function closeMongo(): Promise<void> {
    await client.close();
}
