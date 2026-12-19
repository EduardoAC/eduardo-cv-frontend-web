import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { backup, DatabaseSync } from 'node:sqlite';
import { atomicWrite, privateDirectory, privateFile } from './execution-store.mjs';
import { migrationAudit } from './ledger-migrations.mjs';

const databaseName = 'evolution.sqlite';
const manifestName = 'backup.json';

function privateDigest(file) {
  const stat = fs.lstatSync(file);
  if (!stat.isFile() || stat.uid !== process.getuid() || stat.mode & 0o077) {
    throw Error('Portable database must be owner-only.');
  }
  const handle = fs.openSync(file, 'r');
  try {
    const hash = createHash('sha256');
    const buffer = Buffer.allocUnsafe(64 * 1024);
    let bytes;
    while ((bytes = fs.readSync(handle, buffer)) > 0) hash.update(buffer.subarray(0, bytes));
    return hash.digest('hex');
  } finally {
    fs.closeSync(handle);
  }
}

function inspectBackup(file) {
  const sha256 = privateDigest(file);
  const db = new DatabaseSync(file, { readOnly: true });
  try {
    if (db.prepare('PRAGMA quick_check').get().quick_check !== 'ok'
      || db.prepare('PRAGMA foreign_key_check').get()) throw Error('Invalid SQLite backup.');
    const schema = migrationAudit(db);
    return { sha256, ...schema,
      promptCount: db.prepare('SELECT count(*) AS count FROM prompts').get().count,
      importCount: db.prepare('SELECT count(*) AS count FROM imports').get().count,
      manifestCount: db.prepare('SELECT count(*) AS count FROM manifests').get().count,
    };
  } finally {
    db.close();
  }
}

function stageDirectory(destination) {
  const parent = path.dirname(destination);
  privateDirectory(parent);
  if (fs.lstatSync(destination, { throwIfNoEntry: false })) throw Error('Choose a new portable package or restore directory.');
  return fs.mkdtempSync(path.join(parent, '.factory-stage-'));
}

// Claim the destination atomically so an entry created after the earlier check is never replaced.
function claimStage(stage, destination) {
  fs.mkdirSync(destination, { mode: 0o700 });
  try {
    for (const name of fs.readdirSync(stage)) fs.renameSync(path.join(stage, name), path.join(destination, name));
  } catch (error) {
    fs.rmSync(destination, { recursive: true, force: true });
    throw error;
  }
}

export async function backupLedger(db, directory) {
  const stage = stageDirectory(directory);
  const file = path.join(stage, databaseName);
  try {
    fs.closeSync(fs.openSync(file, 'wx', 0o600));
    await backup(db, file);
    const snapshot = new DatabaseSync(file);
    try { snapshot.exec('PRAGMA journal_mode = DELETE'); }
    finally { snapshot.close(); }
    const receipt = { format: 1, database: databaseName, ...inspectBackup(file) };
    atomicWrite(path.join(stage, manifestName), receipt, false);
    claimStage(stage, directory);
    return receipt;
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }
}

export function restoreLedger(backupDirectory, destination) {
  const source = path.join(backupDirectory, databaseName);
  const receipt = privateFile(path.join(backupDirectory, manifestName));
  if (receipt.format !== 1 || receipt.database !== databaseName || privateDigest(source) !== receipt.sha256) {
    throw Error('Portable backup checksum or format mismatch.');
  }
  const stage = stageDirectory(destination);
  const stagedFile = path.join(stage, databaseName);
  try {
    fs.copyFileSync(source, stagedFile, fs.constants.COPYFILE_EXCL);
    fs.chmodSync(stagedFile, 0o600);
    const inspected = inspectBackup(stagedFile);
    if (!Object.entries(inspected).every(([key, value]) => JSON.stringify(value) === JSON.stringify(receipt[key]))) {
      throw Error('Portable backup checksum or schema mismatch.');
    }
    claimStage(stage, destination);
    return inspected;
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }
}
