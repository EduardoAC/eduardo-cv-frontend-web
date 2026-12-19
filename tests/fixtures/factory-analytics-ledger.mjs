import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { digest, openLedger, recordHistory, recordInvocations, recordLive } from '../../scripts/factory/evolution-ledger.mjs';

export const cli = fileURLToPath(new URL('../../scripts/factory/evolution-command.mjs', import.meta.url));
export const version = '2026-06-02T12:00:00.000Z';
const dates = ['2026-05-31T23:59:00.000Z', '2026-06-01T00:00:00.000Z', '2026-06-01T09:00:00.000Z',
  '2026-06-02T00:00:00.000Z', '2026-06-02T05:00:00.000Z'];

function example(number, total, model, outcome = 'completed') {
  const started = dates[number];
  const finished = outcome === 'completed' ? new Date(Date.parse(started) + 1_000).toISOString() : null;
  return {
    id: digest(['fixture-prompt', number]), workflow: digest('fixture-workflow'),
    started, cutoff: finished ?? version, finished, outcome, provider: 'codex', reportedModel: model,
    category: number % 2 === 1 ? 'documentation' : 'engineering',
    usage: total === null ? {} : { total_tokens: total, input_tokens: total, cached_input_tokens: 0,
      uncached_input_tokens: total, output_tokens: 0, reasoning_output_tokens: 0 },
    rawPrompt: 'FIXTURE PRIVATE PROMPT <script>unapproved</script>',
  };
}

export function fixture(t) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'factory-analytics-test-'));
  t.after(() => fs.rmSync(directory, { recursive: true, force: true }));
  const ledger = path.join(directory, 'ledger');
  const rows = [
    example(0, 100, 'example-a'),
    example(1, 300, 'example-a'),
    example(2, null, 'example-a'),
    example(3, 0, 'example-b'),
    example(4, 9999, 'example-b', 'stop_observed'),
  ];
  const db = openLedger(ledger);
  try {
    for (const row of rows.slice(0, 4)) recordHistory(db, row);
    recordHistory(db, rows[1]);
    recordLive(db, rows[4]);
  } finally {
    db.close();
  }
  const options = { env: { ...process.env, FACTORY_TELEMETRY_ROOT: directory, FACTORY_EVOLUTION_ROOT: ledger } };
  const command = (...args) => JSON.parse(execFileSync(process.execPath, [cli, ...args], {
    ...options, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'],
  }));
  return { directory, ledger, rows, command, options };
}

export function relationshipFixture(t) {
  const sample = fixture(t);
  const db = openLedger(sample.ledger);
  try {
    const [first, second] = sample.rows;
    const invocation = (prompt, key, kind, capability, parent, duration = null) => ({
      id: digest(key), parent: parent ?? prompt.id, kind, capability,
      started: prompt.started, duration,
    });
    const agent = invocation(first, 'reviewer', 'agent', 'agents/engineering-quality-reviewer');
    const intermediate = invocation(first, 'intermediate-agent', 'agent', 'agents/unknown', agent.id);
    recordInvocations(db, first.id, [
      agent, intermediate,
      invocation(first, 'skill', 'skill', 'skills/software-factory', agent.id, 110),
      invocation(first, 'shell', 'tool', 'tools/shell', intermediate.id, 200),
    ]);
    recordInvocations(db, second.id, [
      invocation(second, 'skill', 'skill', 'skills/software-factory'),
      invocation(second, 'shell', 'tool', 'tools/shell'),
    ]);
  } finally {
    db.close();
  }
  const target = path.join(sample.directory, 'relationships');
  sample.command('publish', target, version);
  return target;
}
