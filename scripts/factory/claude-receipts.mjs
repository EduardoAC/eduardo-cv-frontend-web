// Private Claude hook receipts, one JSONL file per session. Kept apart from the hook entry so that
// modules the entry loads lazily can read receipts without importing the entry and deadlocking on
// its top-level await.
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const sha = (value) => createHash('sha256').update(value).digest('hex');

export function receiptFile(store, session) {
  return path.join(store, 'claude', 'receipts', sha(session) + '.jsonl');
}

export function readReceipts(store, session) {
  const file = receiptFile(store, session);
  if (!fs.existsSync(file)) return [];
  return fs.readFileSync(file, 'utf8').split('\n').filter(Boolean).flatMap(line => {
    try { return [JSON.parse(line)]; } catch { return []; }
  });
}
