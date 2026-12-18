import { drizzle } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import * as schema from './schema';

const globalForDb = globalThis as unknown as {
  postgresClient?: ReturnType<typeof postgres>;
};

export function isDatabaseConfigured(): boolean {
  return Boolean(process.env.DATABASE_URL && process.env.DATABASE_URL.startsWith('postgres'));
}

export function getDb() {
  if (!isDatabaseConfigured()) {
    return null;
  }

  // Disable prepare for Supabase Transaction pool mode (port 6543)
  if (!globalForDb.postgresClient) {
    globalForDb.postgresClient = postgres(process.env.DATABASE_URL!, {
      prepare: false,
    });
  }

  return drizzle({ client: globalForDb.postgresClient, schema });
}

export type SaktiDb = NonNullable<ReturnType<typeof getDb>>;
