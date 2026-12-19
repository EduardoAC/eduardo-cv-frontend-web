import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { backup, DatabaseSync } from 'node:sqlite';
import { atomicWrite, privateDirectory, privateFile } from './execution-store.mjs';
import { migrationAudit } from './ledger-migrations.mjs';

const databaseName = 'evolution.sqlite';
const manifestName = 'backup.json';
const exclusiveRename = fileURLToPath(new URL('./rename-directory-exclusive.py', import.meta.url));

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

function prepareStaging(destination) {
  const parent = path.dirname(destination);
  privateDirectory(parent);
  const key = createHash('sha256').update(path.basename(destination)).digest('hex').slice(0, 16);
  const prefix = '.factory-stage-' + key + '-';
  const ownedPrefix = path.join(parent, prefix + process.pid + '-');
  for (const name of fs.readdirSync(parent)) {
    if (!name.startsWith(prefix)) continue;
    const match = /^([1-9]\d*)-[A-Za-z0-9]{6}$/.exec(name.slice(prefix.length));
    if (!match) continue;
    const abandoned = path.join(parent, name);
    const stat = fs.lstatSync(abandoned, { throwIfNoEntry: false });
    if (!stat?.isDirectory() || stat.uid !== process.getuid() || stat.mode & 0o077) continue;
    try { process.kill(Number(match[1]), 0); }
    catch (error) {
      if (error.code !== 'ESRCH') continue;
      // Move the whole directory out of the publisher's reach before deleting any of its files.
      const quarantine = fs.mkdtempSync(ownedPrefix);
      try { fs.renameSync(abandoned, quarantine); }
      catch (error) { if (error.code !== 'ENOENT') throw error; }
      finally { fs.rmSync(quarantine, { recursive: true, force: true }); }
    }
  }
  return ownedPrefix;
}

function syncPath(file) {
  const descriptor = fs.openSync(file, 'r');
  try { fs.fsyncSync(descriptor); }
  finally { fs.closeSync(descriptor); }
}

function claimStage(stage, destination) {
  for (const name of fs.readdirSync(stage)) syncPath(path.join(stage, name));
  syncPath(stage);
  // Node's rename can replace an empty directory. Use the filesystem's exclusive rename primitive.
  const result = spawnSync('python3', [exclusiveRename, stage, destination], { encoding: 'utf8' });
  if (result.status === 73) return false;
  if (result.status !== 0) {
    throw Error('Portable publication requires Python 3 and atomic exclusive directory rename support. '
      + (result.error?.message ?? result.stderr?.trim() ?? 'Rename was interrupted.'));
  }
  syncPath(path.dirname(destination));
  return true;
}

function matchBackupReceipt(inspected, receipt) {
  if (receipt.format !== 1 || receipt.database !== databaseName
    || !Object.entries(inspected).every(([key, value]) => JSON.stringify(value) === JSON.stringify(receipt[key]))) {
    throw Error('Portable backup checksum or schema mismatch.');
  }
}

function existingBackup(directory) {
  privateDirectory(directory);
  const receipt = privateFile(path.join(directory, manifestName));
  matchBackupReceipt(inspectBackup(path.join(directory, databaseName)), receipt);
  return receipt;
}

export async function backupLedger(db, directory) {
  const prefix = prepareStaging(directory);
  if (fs.lstatSync(directory, { throwIfNoEntry: false })) return existingBackup(directory);
  const stage = fs.mkdtempSync(prefix);
  const file = path.join(stage, databaseName);
  try {
    fs.closeSync(fs.openSync(file, 'wx', 0o600));
    await backup(db, file);
    const snapshot = new DatabaseSync(file);
    try { snapshot.exec('PRAGMA journal_mode = DELETE'); }
    finally { snapshot.close(); }
    const receipt = { format: 1, database: databaseName, ...inspectBackup(file) };
    atomicWrite(path.join(stage, manifestName), receipt, false);
    return claimStage(stage, directory) ? receipt : existingBackup(directory);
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
  const prefix = prepareStaging(destination);
  if (fs.lstatSync(destination, { throwIfNoEntry: false })) throw Error('Choose a new restore directory.');
  const stage = fs.mkdtempSync(prefix);
  const stagedFile = path.join(stage, databaseName);
  try {
    fs.copyFileSync(source, stagedFile, fs.constants.COPYFILE_EXCL);
    fs.chmodSync(stagedFile, 0o600);
    const inspected = inspectBackup(stagedFile);
    matchBackupReceipt(inspected, receipt);
    if (!claimStage(stage, destination)) throw Error('Choose a new restore directory.');
    return inspected;
  } finally {
    fs.rmSync(stage, { recursive: true, force: true });
  }
}
