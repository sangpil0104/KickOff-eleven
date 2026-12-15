import { createClient, type Client, type Config, type InValue, type ResultSet } from '@libsql/client';
import { mkdir } from 'node:fs/promises';
import { ROOM_SCHEMA } from '../db/bootstrap';

class Statement {
  constructor(readonly client: Client, readonly sql: string, readonly args: InValue[] = []) {}
  bind(...args: InValue[]) { return new Statement(this.client, this.sql, args); }
  async all<T>() {
    const result = await this.client.execute({ sql: this.sql, args: this.args });
    return { results: result.rows as unknown as T[] };
  }
  async first<T>(): Promise<T | null> { return (await this.all<T>()).results[0] ?? null; }
  async run() { return changed(await this.client.execute({ sql: this.sql, args: this.args })); }
}

const changed = (result: ResultSet) => ({ meta: { changes: result.rowsAffected } });

export class RoomDatabase {
  constructor(readonly client: Client) {}
  prepare(sql: string) { return new Statement(this.client, sql); }
  async batch(statements: Statement[]) {
    // Both ready flags and kickoff must commit together, including across instances.
    const results = await this.client.batch(statements.map(({ sql, args }) => ({ sql, args })), 'write');
    return results.map(changed);
  }
}

export async function connectDatabase(config: Config) {
  const client = createClient(config);
  try {
    if (config.url.startsWith('file:')) {
      await client.execute('PRAGMA busy_timeout = 5000');
      await client.execute('PRAGMA journal_mode = WAL');
    }
    // Idempotent on cold starts; never resets existing rooms or match snapshots.
    await client.batch(ROOM_SCHEMA, 'write');
    return new RoomDatabase(client);
  } catch (error) {
    client.close();
    throw error;
  }
}

async function configuredDatabase() {
  const url = process.env.TURSO_DATABASE_URL?.trim();
  const authToken = process.env.TURSO_AUTH_TOKEN?.trim();
  const localFile = url?.startsWith('file:');
  if (process.env.VERCEL && (!url || localFile || !authToken || !/^(libsql|https):\/\//.test(url))) {
    throw new Error('Vercel requires TURSO_DATABASE_URL and TURSO_AUTH_TOKEN for a shared remote database.');
  }
  if (url && !localFile && !authToken) throw new Error('TURSO_AUTH_TOKEN is required for the remote room database.');
  if (!url && authToken) throw new Error('Set TURSO_DATABASE_URL together with TURSO_AUTH_TOKEN.');
  if (!url) await mkdir('.data', { recursive: true });
  return connectDatabase({ url: url || 'file:.data/kickoff.db', ...(localFile || !url ? {} : { authToken }) });
}

// Only the connection is cached; authoritative room data lives in the database.
const shared = globalThis as typeof globalThis & { kickoffDatabase?: Promise<RoomDatabase> };
export function database(): Promise<RoomDatabase> {
  return shared.kickoffDatabase ??= configuredDatabase().catch(error => {
    delete shared.kickoffDatabase;
    throw error;
  });
}
