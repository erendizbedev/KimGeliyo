/**
 * Testler için D1 benzeri veritabanı: Node'un yerleşik SQLite'ı (node:sqlite) üstünde,
 * gerçek şema (migrations/*.sql) ile. Yalnızca API'nin kullandığı D1 yöntemleri var.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';

type Stmt = { all(...p: unknown[]): unknown[]; get(...p: unknown[]): unknown; run(...p: unknown[]): { changes: number } };
type Sync = { exec(sql: string): void; prepare(sql: string): Stmt };

const require = createRequire(import.meta.url);
const { DatabaseSync } = require('node:sqlite') as { DatabaseSync: new (path: string) => Sync };

const MIGRATIONS = join(__dirname, '..', 'migrations');

export function createTestDb() {
  const db = new DatabaseSync(':memory:');
  db.exec('PRAGMA foreign_keys = ON');
  for (const f of readdirSync(MIGRATIONS).filter((n) => n.endsWith('.sql')).sort()) {
    db.exec(readFileSync(join(MIGRATIONS, f), 'utf8'));
  }
  // ?1 gibi numaralı parametreler node:sqlite'ta da çalışır.
  const prepare = (sql: string) => {
    let params: unknown[] = [];
    const stmt = {
      bind(...p: unknown[]) {
        params = p;
        return stmt;
      },
      async first<T>() {
        return ((db.prepare(sql).get(...params) as T | undefined) ?? null) as T | null;
      },
      async all<T>() {
        return { results: db.prepare(sql).all(...params) as T[], success: true };
      },
      async run() {
        return stmt.runSync();
      },
      runSync() {
        const r = db.prepare(sql).run(...params);
        return { success: true, meta: { changes: r.changes } };
      },
    };
    return stmt;
  };
  // D1 batch: hepsi tek işlemde; biri hata verirse hiçbiri yazılmaz.
  const batch = async (stmts: Array<ReturnType<typeof prepare>>) => {
    db.exec('BEGIN');
    try {
      const out = stmts.map((s) => s.runSync());
      db.exec('COMMIT');
      return out;
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
  };
  return { DB: { prepare, batch } as unknown as D1Database, raw: db };
}
