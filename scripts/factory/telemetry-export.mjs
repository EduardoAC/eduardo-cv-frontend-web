// The public export of the ai-execution-telemetry package (export/v1.2), the only telemetry input of the public
// analytics projection. It is read from a directory the package wrote with `export --profile public`: the
// manifest and the rollups it lists, each checked against its recorded SHA-256. Nothing here opens the package's
// store or imports its code; a different schema or profile is refused.
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const exportSchema = 'export/v1.2';
const views = ['client', 'tool', 'skill', 'agent', 'kind', 'prompt'];
const sha256 = (data) => createHash('sha256').update(data).digest('hex');

/** @param {string} directory */
export function readTelemetryExport(directory) {
  const manifestText = fs.readFileSync(path.join(directory, 'manifest.json'), 'utf8');
  const manifest = JSON.parse(manifestText);
  assert.ok(manifest.schema === exportSchema && manifest.kind === 'manifest', `Telemetry export must be ${exportSchema}.`);
  assert.equal(manifest.profile, 'public', 'Only the public telemetry export can feed public analytics.');
  const rollups = {};
  for (const view of views) {
    const entry = manifest.files.find((file) => file.path === `rollup-${view}.json`);
    assert.ok(entry, `Telemetry export lacks rollup-${view}.json.`);
    const text = fs.readFileSync(path.join(directory, entry.path), 'utf8');
    assert.equal(sha256(text), entry.sha256, `Telemetry export file ${entry.path} differs from its manifest.`);
    const doc = JSON.parse(text);
    assert.ok(doc.schema === exportSchema && doc.kind === 'rollup' && doc.profile === 'public' && Array.isArray(doc.rows),
      `Telemetry export file ${entry.path} is not a public ${exportSchema} rollup.`);
    rollups[view] = doc.rows;
  }
  return { manifest, rollups, digest: sha256(manifestText) };
}
