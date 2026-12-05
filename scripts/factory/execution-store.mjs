import fs from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

const same = (left, right) => JSON.stringify(left) === JSON.stringify(right);

export function privateDirectory(directory) {
  fs.mkdirSync(directory, { recursive: true, mode: 0o700 });
  const stat = fs.lstatSync(directory);
  if (!stat.isDirectory() || stat.uid !== process.getuid() || stat.mode & 0o077) {
    throw Error('Telemetry directory must be owned by the current user and mode 0700.');
  }
}

export function atomicWrite(file, value, replace) {
  const temporary = path.join(path.dirname(file), '.write-' + randomUUID());
  fs.writeFileSync(temporary, JSON.stringify(value, null, 2) + '\n', { mode: 0o600, flag: 'wx' });
  try {
    if (replace) fs.renameSync(temporary, file);
    else fs.linkSync(temporary, file);
  } finally {
    fs.rmSync(temporary, { force: true });
  }
}

export function privateFile(file) {
  const stat = fs.lstatSync(file);
  if (!stat.isFile() || stat.uid !== process.getuid() || stat.mode & 0o077) {
    throw Error('Telemetry file must be private and regular.');
  }
  return JSON.parse(fs.readFileSync(file, 'utf8'));
}

export function snapshotFile(store, startedAt, executionId) {
  const [year, month, day] = startedAt.slice(0, 10).split('-');
  return path.join(store, 'prompts', year, month, day, startedAt + '-' + executionId, 'execution.json');
}


function requestIndex(execution) {
  const entries = new Map();
  for (const node of [execution, ...execution.delegates]) {
    for (const request of node.requests) {
      if (entries.has(request.id) || request.parent_id !== node.id) throw Error('Conflicting canonical request identity.');
      entries.set(request.id, request);
    }
  }
  return entries;
}

function preservesEvidence(candidate, previous) {
  const newer = new Map([candidate, ...candidate.delegates].map((node) => [node.id, node]));
  return [previous, ...previous.delegates].every((node) => {
    const next = newer.get(node.id);
    if (!next) return node.outcome === undefined && candidate.delegates.some((delegate) =>
      delegate.spawn_ref && delegate.spawn_ref === (node.spawn_ref ?? node.id));
    if (next.parent_id !== node.parent_id || (node.finished_at && next.finished_at !== node.finished_at)
      || (node.finished_at && next.outcome !== node.outcome)
      || (node.outcome === 'stop_observed' && next.outcome === 'open')) return false;
    const tools = new Map(next.tools.map((tool) => [tool.id, tool]));
    return node.tools.every((tool) => {
      const update = tools.get(tool.id);
      return update && (!tool.started_at || tool.started_at === update.started_at)
        && (!tool.finished_at || same(tool, update));
    });
  });
}

function chooseSnapshot(previous, candidate) {
  const incoming = requestIndex(candidate);
  if (!previous) return candidate;
  if (same(previous, candidate)) return previous;
  if (previous.id !== candidate.id || previous.started_at !== candidate.started_at) {
    throw Error('Conflicting prompt snapshot.');
  }
  const saved = requestIndex(previous);
  for (const [key, record] of saved) {
    if (incoming.has(key) && !same(incoming.get(key), record)) throw Error('Conflicting prompt snapshot.');
  }
  const candidateKeepsRequests = [...saved.keys()].every((key) => incoming.has(key));
  const savedKeepsRequests = [...incoming.keys()].every((key) => saved.has(key));
  if (candidateKeepsRequests && preservesEvidence(candidate, previous)) return candidate;
  if (savedKeepsRequests && preservesEvidence(previous, candidate)) return previous;
  throw Error('Incomparable prompt snapshots. Retry with complete rollout evidence.');
}

export function* canonicalFiles(directory, depth = 0) {
  if (!fs.existsSync(directory)) return;
  const stat = fs.lstatSync(directory);
  if (!stat.isDirectory() || stat.uid !== process.getuid() || stat.mode & 0o077) {
    throw Error('Canonical execution directory must be private and regular.');
  }
  for (const entry of fs.readdirSync(directory, { withFileTypes: true })) {
    const target = path.join(directory, entry.name);
    if (depth === 4 && entry.name === 'execution.json') yield target;
    if (depth < 4 && entry.isDirectory()) yield* canonicalFiles(target, depth + 1);
  }
}

function withStoreLock(store, action) {
  const lock = path.join(store, '.capture.lock');
  const deadline = performance.now() + 1500;
  const sleep = new Int32Array(new SharedArrayBuffer(4));
  for (;;) {
    try {
      fs.mkdirSync(lock, { mode: 0o700 });
      break;
    } catch (error) {
      if (error.code !== 'EEXIST') throw error;
      if (performance.now() >= deadline) throw Error('Capture store is busy or its lock needs recovery.');
      Atomics.wait(sleep, 0, 0, 20);
    }
  }
  try { return action(); }
  finally { fs.rmdirSync(lock); }
}

export function markInterruption(store, id) {
  if (!fs.existsSync(store)) return null;
  return withStoreLock(store, () => {
    const claims = [...canonicalFiles(path.join(store, 'prompts'))]
      .filter((file) => path.basename(path.dirname(file)).endsWith('-' + id));
    if (claims.length > 1) throw Error('Multiple files claim the canonical execution identity.');
    const file = claims[0];
    if (!file) return null;
    const previous = privateFile(file);
    if (previous.id !== id) throw Error('Conflicting prompt snapshot.');
    if (!previous.interruption_observed) atomicWrite(file, { ...previous, interruption_observed: true }, true);
    return file;
  });
}

export function storeSnapshot(store, value, { existingOnly = false } = {}) {
  privateDirectory(store);
  return withStoreLock(store, () => {
    const paths = [...canonicalFiles(path.join(store, 'prompts'))];
    const claims = paths.filter((file) => path.basename(path.dirname(file)).endsWith('-' + value.id));
    if (claims.length > 1) throw Error('Multiple files claim the canonical execution identity.');
    const previous = claims.length ? privateFile(claims[0]) : null;
    if (!previous && existingOnly) return null;
    let candidate = value;
    if (previous && previous.started_at !== value.started_at) {
      if (previous.start_source !== 'hook_receipt' && value.start_source !== 'hook_receipt') {
        throw Error('Conflicting native start for one execution identity.');
      }
      candidate = { ...value, started_at: previous.started_at,
        start_source: previous.start_source, native_started_at: value.start_source ? previous.native_started_at : value.started_at };
      if (candidate.finished_at && candidate.started_at <= candidate.finished_at) {
        candidate.elapsed_ms = Date.parse(candidate.finished_at) - Date.parse(candidate.started_at);
      }
    }
    if (previous?.interruption_observed) candidate = { ...candidate, interruption_observed: true };
    const next = chooseSnapshot(previous, candidate);
    const file = claims[0] ?? snapshotFile(store, next.started_at, next.id);
    if (next === previous) return file;

    // The canonical files remain the identity registry. Check and publish under the same lock.
    const incoming = requestIndex(next);
    for (const existing of paths) {
      if (existing === file) continue;
      const recorded = privateFile(existing);
      if (recorded.id === next.id || [...requestIndex(recorded).keys()].some((key) => incoming.has(key))) {
        throw Error('Canonical execution or response identity belongs to another snapshot.');
      }
    }
    const [year, month, day] = next.started_at.slice(0, 10).split('-');
    let current = store;
    for (const part of ['prompts', year, month, day, path.basename(path.dirname(file))]) {
      current = path.join(current, part);
      privateDirectory(current);
    }
    atomicWrite(file, next, !!previous);
    return file;
  });
}
