import fs from 'node:fs';
import path from 'node:path';

const uuid = (value) => typeof value === 'string' && /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
const headerLimit = 1024 * 1024;

// Read only the identity header during discovery. Child transcripts are opened after a native parent match.
function sessionHeader(file) {
  const descriptor = fs.openSync(file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
  try {
    const stat = fs.fstatSync(descriptor);
    if (!stat.isFile() || stat.uid !== process.getuid()) return null;
    const buffer = Buffer.allocUnsafe(8192);
    const chunks = [];
    for (let length = 0; length < headerLimit; length += buffer.length) {
      const read = fs.readSync(descriptor, buffer);
      if (!read) return null;
      const newline = buffer.subarray(0, read).indexOf(10);
      chunks.push(Buffer.from(buffer.subarray(0, newline < 0 ? read : newline)));
      if (newline >= 0) {
        const row = JSON.parse(Buffer.concat(chunks).toString('utf8'));
        return row.type === 'session_meta' ? row.payload : null;
      }
    }
    return null;
  } finally {
    fs.closeSync(descriptor);
  }
}

const delegated = (meta) => meta?.thread_source === 'subagent' || Boolean(meta?.source?.subagent?.thread_spawn);

export function codexRolloutLinks(sessions, workspace, rootMetadata, parseRows) {
  const byParent = new Map();
  const byChild = new Map();
  const cache = new Map();
  let indexed = false;
  function index() {
    if (indexed) return;
    indexed = true;
    const candidates = new Map();
    for (const relative of fs.readdirSync(sessions, { recursive: true, withFileTypes: true })) {
      const match = /-([a-f0-9-]{36})\.jsonl$/i.exec(relative.name);
      const id = match?.[1];
      if (!relative.isFile() || !uuid(id) || id === rootMetadata.id) continue;
      if (candidates.has(id)) {
        candidates.set(id, null);
        continue;
      }
      candidates.set(id, path.join(relative.parentPath, relative.name));
    }
    for (const [child, file] of candidates) {
      if (!file) continue;
      let header;
      try {
        if (fs.realpathSync(file) !== file) continue;
        header = sessionHeader(file);
        const parent = header?.parent_thread_id ?? header?.source?.subagent?.thread_spawn?.parent_thread_id;
        const declaredParent = header?.source?.subagent?.thread_spawn?.parent_thread_id;
        if (!delegated(header) || !uuid(parent) || declaredParent && declaredParent !== parent || header.id !== child
          || header.creator_account_id !== rootMetadata.creator_account_id
          || header.creator_user_id !== rootMetadata.creator_user_id
          || typeof header.cwd !== 'string' || fs.realpathSync(header.cwd) !== workspace) continue;
        byChild.set(child, { file, parent });
        if (!byParent.has(parent)) byParent.set(parent, []);
        byParent.get(parent).push(child);
      } catch (error) {
        if (!(error instanceof SyntaxError) && !['ENOENT', 'ELOOP', 'EACCES', 'EPERM'].includes(error.code)) throw error;
      }
    }
  }
  function read(child, parent) {
    index();
    const registered = byChild.get(child);
    if (!registered || registered.parent !== parent) return null;
    if (cache.has(child)) return cache.get(child);
    try {
      if (fs.realpathSync(registered.file) !== registered.file) return null;
      const descriptor = fs.openSync(registered.file, fs.constants.O_RDONLY | fs.constants.O_NOFOLLOW | fs.constants.O_NONBLOCK);
      let rows;
      try {
        const stat = fs.fstatSync(descriptor);
        if (!stat.isFile() || stat.uid !== process.getuid()) return null;
        rows = parseRows(fs.readFileSync(descriptor, 'utf8'));
      } finally {
        fs.closeSync(descriptor);
      }
      const meta = rows[0]?.payload;
      const nativeParent = meta?.parent_thread_id ?? meta?.source?.subagent?.thread_spawn?.parent_thread_id;
      if (rows[0]?.type !== 'session_meta' || !delegated(meta) || meta.id !== child || nativeParent !== parent
        || meta.creator_account_id !== rootMetadata.creator_account_id || meta.creator_user_id !== rootMetadata.creator_user_id
        || typeof meta.cwd !== 'string' || fs.realpathSync(meta.cwd) !== workspace) return null;
      cache.set(child, rows);
      return rows;
    } catch (error) {
      if (!(error instanceof SyntaxError) && !['ENOENT', 'ELOOP', 'EACCES', 'EPERM'].includes(error.code)) throw error;
      return null;
    }
  }
  function children(parent) {
    index();
    return (byParent.get(parent) ?? []).slice().sort();
  }
  return { read, children };
}
