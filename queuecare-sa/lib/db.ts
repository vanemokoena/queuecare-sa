import { Pool, type PoolClient, types } from "pg";

types.setTypeParser(1082, (v) => v); // keep DATE as 'YYYY-MM-DD'

const globalForDb = globalThis as unknown as { pool?: Pool };

/** Strips a pasted `psql` prefix or surrounding quotes. */
export function databaseUrl() {
  return (process.env.DATABASE_URL || "").trim().replace(/^psql\s+/, "").replace(/^['"]|['"]$/g, "");
}

function pool() {
  if (!globalForDb.pool) {
    const url = databaseUrl();
    if (!url) throw new Error("DATABASE_URL is not set");
    globalForDb.pool = new Pool({ connectionString: url, max: 5, idleTimeoutMillis: 10_000 });
    globalForDb.pool.on("error", (e) => console.error("db pool error", e.message));
  }
  return globalForDb.pool;
}

export type Db = Pool | PoolClient;

export async function q<T = any>(text: string, params: unknown[] = [], db: Db = pool()): Promise<T[]> {
  const res = await db.query(text, params as any[]);
  return res.rows as T[];
}

export async function one<T = any>(text: string, params: unknown[] = [], db: Db = pool()): Promise<T | undefined> {
  return (await q<T>(text, params, db))[0];
}

export async function tx<T>(fn: (c: PoolClient) => Promise<T>): Promise<T> {
  const client = await pool().connect();
  try {
    await client.query("begin");
    const out = await fn(client);
    await client.query("commit");
    return out;
  } catch (e) {
    await client.query("rollback").catch(() => {});
    throw e;
  } finally {
    client.release();
  }
}
