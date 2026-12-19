// Read-only parity check between the private ledger, its authenticated loopback API and an individual export.
// Prints counts and digests only; never prompt content or private identifiers.
import { spawn, execFileSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { digest, openLedger } from './evolution-ledger.mjs';

const cli = fileURLToPath(new URL('./evolution-command.mjs', import.meta.url));
const store = process.env.FACTORY_TELEMETRY_ROOT ?? path.join(os.homedir(), '.software-factory', 'telemetry');
const directory = process.env.FACTORY_EVOLUTION_ROOT ?? path.join(store, 'evolution');
const receipts = path.join(store, 'prompts');
const work = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-parity-'));
fs.chmodSync(work, 0o700);
// Remove the private export and token on every exit path, including failures before the checks start.
let server = null;
process.on('exit', () => { server?.kill(); fs.rmSync(work, { recursive: true, force: true }); });
for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => process.exit(130));
const tokenFile = path.join(work, 'token.json');
const token = randomBytes(32).toString('hex');
fs.writeFileSync(tokenFile, JSON.stringify({ token }), { mode: 0o600 });
const env = { ...process.env, FACTORY_EVOLUTION_ROOT: directory, FACTORY_TELEMETRY_ROOT: store };

const db = openLedger(directory, true);
const ledger = new Map(db.prepare('SELECT id, history IS NOT NULL AS history, history, live FROM prompts').all()
  .map(row => [row.id, row]));
db.close();

const exported = JSON.parse(execFileSync(process.execPath, [cli, 'export', path.join(work, 'export')], { env, encoding: 'utf8' }));
const manifest = JSON.parse(fs.readFileSync(path.join(exported.directory, 'manifest.json'), 'utf8'));
const exportDigest = new Map(manifest.entries.map(entry => [entry.id, entry.digest]));
let exportFileMismatch = 0;
for (const entry of manifest.entries) {
  if (digest(JSON.parse(fs.readFileSync(path.join(exported.directory, entry.file), 'utf8'))) !== entry.digest) exportFileMismatch++;
}

server = spawn(process.execPath, [cli, 'serve', '0', tokenFile], { env, stdio: ['ignore', 'pipe', 'pipe'] });
const port = await new Promise((resolve, reject) => {
  server.stdout.on('data', chunk => { const m = /127\.0\.0\.1:(\d+)/.exec(String(chunk)); if (m) resolve(Number(m[1])); });
  server.once('exit', code => reject(Error('API exited ' + code)));
});
const call = async (route, auth = true) => {
  const response = await fetch('http://127.0.0.1:' + port + route, auth ? { headers: { authorization: 'Bearer ' + token } } : {});
  return { status: response.status, body: response.status === 200 ? await response.json() : null };
};

try {
  const listed = [];
  for (let offset = 0; offset !== null;) {
    const { body } = await call('/v1/prompts?offset=' + offset);
    listed.push(...body.prompts.map(row => row.id));
    offset = body.nextOffset;
  }
  let apiMismatch = 0;
  let apiMissing = 0;
  for (const id of listed) {
    const { status, body } = await call('/v1/prompts/' + id);
    if (status !== 200) apiMissing++;
    else if (digest(body) !== exportDigest.get(id)) apiMismatch++;
  }
  const historical = [...ledger.values()].filter(row => row.history);
  const measured = historical.filter(row => Number.isSafeInteger(JSON.parse(row.history).usage?.total_tokens));
  const unmeasured = historical.filter(row => !Number.isSafeInteger(JSON.parse(row.history).usage?.total_tokens));
  const sample = [...measured.slice(0, 5), unmeasured[0]];
  const sampled = [];
  for (const row of sample) {
    const { status, body } = await call('/v1/prompts/' + row.id);
    sampled.push({ status, exportMatches: status === 200 && digest(body) === exportDigest.get(row.id),
      measured: Number.isSafeInteger(body?.usage?.total_tokens) });
  }
  const unmatched = [];
  for (const file of fs.readdirSync(receipts, { recursive: true }).filter(f => f.endsWith('execution.json'))) {
    const receipt = JSON.parse(fs.readFileSync(path.join(receipts, file), 'utf8'));
    if (receipt.outcome === 'open' && !ledger.has(receipt.id)) unmatched.push(receipt.id);
  }
  const unmatchedStatus = unmatched.length ? (await call('/v1/prompts/' + unmatched[0])).status : null;
  const unauthenticated = (await call('/v1/prompts', false)).status;
  console.log(JSON.stringify({
    ledgerPrompts: ledger.size, historical: historical.length, historicalMeasured: measured.length,
    listedThroughApi: listed.length, uniqueListed: new Set(listed).size,
    listedEqualsLedger: listed.length === ledger.size && listed.every(id => ledger.has(id)),
    exportCount: exported.count, exportFileMismatch, apiMissing, apiMismatch,
    sample: sampled, unmatchedReceipts: unmatched.length, unmatchedApiStatus: unmatchedStatus,
    unauthenticatedStatus: unauthenticated,
  }, null, 1));
} finally {
  server.kill();
  fs.rmSync(work, { recursive: true, force: true });
}
