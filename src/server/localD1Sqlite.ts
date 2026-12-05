/**
 * Local Node.js 22 SQLite D1-Compatible Emulation Adapter
 * Used strictly by `server.ts` during local development / AI Studio preview when
 * Cloudflare Workers native `env.CORE_DB` binding or Remote Cloudflare D1 REST credentials
 * are not attached. Executes the exact same SQLite schema & parameterized queries as Cloudflare D1.
 */

import fs from 'fs';
import path from 'path';
import { DatabaseSync } from 'node:sqlite';
import type { D1DatabaseLike, D1ExecResult, D1PreparedStatementLike } from '../edge/cloudflareDb.ts';

let singletonDb: D1DatabaseLike | null = null;

function sanitizeSqliteParam(val: unknown): string | number | bigint | Uint8Array | null {
  if (val === null || val === undefined) return null;
  if (typeof val === 'string' || typeof val === 'number' || typeof val === 'bigint') return val;
  if (typeof val === 'boolean') return val ? 1 : 0;
  if (val instanceof Uint8Array) return val;
  return JSON.stringify(val);
}

export function getLocalD1SqliteAdapter(): D1DatabaseLike {
  if (singletonDb) return singletonDb;

  const baseDir = path.resolve(process.cwd(), '.data');
  if (!fs.existsSync(baseDir)) {
    fs.mkdirSync(baseDir, { recursive: true });
  }
  const dbPath = path.resolve(baseDir, 'cloudflare-d1-core.sqlite');
  if (!dbPath.startsWith(baseDir + path.sep)) {
    throw new Error('Resolved SQLite database path escapes base directory.');
  }

  const sqlite = new DatabaseSync(dbPath);
  sqlite.exec('PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');

  singletonDb = {
    prepare(query: string): D1PreparedStatementLike {
      let boundValues: unknown[] = [];
      const stmt: D1PreparedStatementLike = {
        bind(...values: unknown[]) {
          boundValues = values;
          return stmt;
        },
        async all<T = Record<string, unknown>>(): Promise<D1ExecResult<T>> {
          const prepared = sqlite.prepare(query);
          const params = boundValues.map(sanitizeSqliteParam);
          const rows = prepared.all(...params) as T[];
          return { results: rows, success: true };
        },
        async first<T = Record<string, unknown>>(): Promise<T | null> {
          const prepared = sqlite.prepare(query);
          const params = boundValues.map(sanitizeSqliteParam);
          const row = prepared.get(...params) as T | undefined;
          return row ?? null;
        },
        async run(): Promise<D1ExecResult> {
          const prepared = sqlite.prepare(query);
          const params = boundValues.map(sanitizeSqliteParam);
          const info = prepared.run(...params);
          return {
            results: [],
            success: true,
            meta: {
              changes: Number(info.changes ?? 0),
              last_row_id: Number(info.lastInsertRowid ?? 0),
            },
          };
        },
      };
      return stmt;
    },
  };

  return singletonDb;
}
