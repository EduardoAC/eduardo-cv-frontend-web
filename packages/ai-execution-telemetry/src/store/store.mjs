// telemetry.sqlite: open, migrate and inspect. Writes only under the home; WAL; owner-only files.
// Migrations apply in one IMMEDIATE transaction, which also serialises concurrent hooks.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { fileURLToPath } from 'node:url';

export const migrationsDir = path.join(path.dirname(fileURLToPath(import.meta.url)), 'migrations');
export const databaseName = 'telemetry.sqlite';
export const databasePath = (home) => path.join(home, databaseName);

export function listMigrations() {
  return fs.readdirSync(migrationsDir).filter((name) => /^\d{4}_[a-z0-9_]+\.sql$/.test(name)).sort().map((name) => {
    const sql = fs.readFileSync(path.join(migrationsDir, name), 'utf8');
    return { version: Number(name.slice(0, 4)), name, sql, sha256: createHash('sha256').update(sql).digest('hex') };
  });
}

const hasTable = (db, name) => !!db.prepare("SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = ?").get(name);

// Applied, pending and changed migrations. A changed applied migration is a hard error for migrate.
export function schemaState(db) {
  const applied = db && hasTable(db, 'schema_migrations')
    ? db.prepare('SELECT version, name, sha256 FROM schema_migrations ORDER BY version').all() : [];
  const files = listMigrations();
  const known = new Map(applied.map((row) => [row.version, row]));
  return {
    version: applied.length ? applied.at(-1).version : 0,
    applied: applied.map((row) => row.name),
    pending: files.filter((file) => !known.has(file.version)).map((file) => file.name),
    changed: files.filter((file) => known.has(file.version) && known.get(file.version).sha256 !== file.sha256).map((file) => file.name),
  };
}

export function migrate(db, now = () => new Date().toISOString()) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const state = schemaState(db);
    if (state.changed.length) throw Object.assign(Error(`Applied migrations changed: ${state.changed.join(', ')}`), { code: 'store' });
    const applied = [];
    for (const file of listMigrations().filter((entry) => state.pending.includes(entry.name))) {
      db.exec(file.sql);
      db.prepare('INSERT INTO schema_migrations (version, name, sha256, applied_at) VALUES (?, ?, ?, ?)')
        .run(file.version, file.name, file.sha256, now());
      applied.push(file.name);
    }
    db.exec('COMMIT');
    return applied;
  } catch (error) {
    db.exec('ROLLBACK');
    throw error;
  }
}

// Open the store. Read-only opens never create anything and return null when the store is missing.
export function openStore(home, { readOnly = false, migrate: apply = true } = {}) {
  const file = databasePath(home);
  if (readOnly) {
    if (!fs.existsSync(file)) return null;
    const db = new DatabaseSync(file, { readOnly: true });
    db.exec('PRAGMA busy_timeout = 5000');
    return db;
  }
  fs.mkdirSync(home, { recursive: true, mode: 0o700 });
  const db = new DatabaseSync(file);
  try {
    db.exec('PRAGMA busy_timeout = 5000; PRAGMA journal_mode = WAL; PRAGMA foreign_keys = ON;');
    fs.chmodSync(file, 0o600);
    if (apply) migrate(db);
  } catch (error) {
    db.close();
    throw error;
  }
  return db;
}

export function rowCounts(db) {
  const tables = db.prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name NOT LIKE 'sqlite_%' ORDER BY name").all();
  return Object.fromEntries(tables.map(({ name }) => [name, db.prepare(`SELECT count(*) AS n FROM "${name}"`).get().n]));
}

// Run fn inside an IMMEDIATE transaction.
export function transaction(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try { const result = fn(); db.exec('COMMIT'); return result; } catch (error) { db.exec('ROLLBACK'); throw error; }
}
