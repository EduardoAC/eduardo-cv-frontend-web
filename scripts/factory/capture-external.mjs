// Claude Code capture for the owner's other repositories. Their cost tree goes to a private store of its own,
// never to this site's Factory ledger, so the public Factory analytics stay about this repository alone.
//   hook                   Claude Code hook entry (stdin event). Indexes the session; prints nothing, exits 0.
//   backfill <repo>        Index every stored transcript of the repository and its Claude worktrees.
//   report <repo> [--json] Per-day prompts, requests, tokens and API-equivalent USD, from the transcripts.
// Store: ~/.software-factory/external/<repository folder name>/ (0700). Counts only: no prompt text, paths or ids.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { aiet } from './aiet.mjs';
import { claudeRecords } from './claude-capture.mjs';
import { loadRateCards } from './pricing.mjs';
import { privateDirectory } from './execution-store.mjs';

const handled = new Set(['Stop', 'SubagentStop', 'SessionEnd', 'PreCompact']);
const factoryHome = () => path.join(os.homedir(), '.software-factory');
const claudeProjects = () => path.join(process.env.CLAUDE_CONFIG_DIR ?? path.join(os.homedir(), '.claude'), 'projects');
const telemetryStore = () => process.env.FACTORY_TELEMETRY_ROOT ?? path.join(factoryHome(), 'telemetry');

// The repository root of a working directory: the main checkout for a Claude worktree under .claude/worktrees.
export function repositoryRoot(cwd) {
  const real = fs.realpathSync(cwd);
  const marker = `${path.sep}.claude${path.sep}worktrees${path.sep}`;
  return real.includes(marker) ? real.slice(0, real.indexOf(marker)) : real;
}

// The engine's project file for an external repository lives in its private store, so nothing is added to that
// repository. It takes this project's price weights; its instruction and skill rules stay the package defaults.
const ownConfig = new URL('../../.ai-execution-telemetry.json', import.meta.url);
export function externalHome(repo, base = factoryHome()) {
  const name = path.basename(repo);
  if (!/^[\w.-]{1,100}$/.test(name)) throw Error('Unsupported repository folder name.');
  const home = path.join(base, 'external', name);
  for (const dir of [base, path.join(base, 'external'), home]) privateDirectory(dir);
  const config = path.join(home, '.ai-execution-telemetry.json');
  const value = JSON.stringify({ version: 1, weights: JSON.parse(fs.readFileSync(ownConfig, 'utf8')).weights }, null, 2) + '\n';
  if (!fs.existsSync(config) || fs.readFileSync(config, 'utf8') !== value) fs.writeFileSync(config, value, { mode: 0o600 });
  return home;
}
const projectFile = (home) => path.join(home, '.ai-execution-telemetry.json');

// Claude Code names a project folder after its path with every non-alphanumeric character as '-'.
const slug = (dir) => dir.replace(/[^A-Za-z0-9]/g, '-');
export function transcriptDirs(repo, projects = claudeProjects()) {
  const own = slug(repo);
  return fs.existsSync(projects) ? fs.readdirSync(projects)
    .filter((name) => name === own || name.startsWith(own + '--claude-worktrees-'))
    .map((name) => path.join(projects, name)) : [];
}

export function hook(event, { base = factoryHome(), projects = claudeProjects(), self = null } = {}) {
  if (!handled.has(event?.hook_event_name) || typeof event.transcript_path !== 'string' || typeof event.cwd !== 'string') return null;
  const repo = repositoryRoot(event.cwd);
  // This repository has its own capture; a second copy here would double count it.
  if (self && (repo === self || repo.startsWith(self + path.sep))) return null;
  const transcript = fs.realpathSync(event.transcript_path);
  if (path.relative(fs.realpathSync(projects), transcript).startsWith('..')) throw Error('Transcript outside the Claude Code projects store.');
  const home = externalHome(repo, base);
  const run = aiet(['capture', '--transcript', transcript], { home, project: projectFile(home) });
  if (!run.ok) throw Error('capture failed');
  return run;
}

export function backfill(repo, { base = factoryHome(), projects = claudeProjects() } = {}) {
  const home = externalHome(repo, base);
  return transcriptDirs(repo, projects).map((dir) => {
    const run = aiet(['backfill', '--transcripts', dir], { home, project: projectFile(home), timeout: 600_000 });
    return { ok: run.ok === true, result: run.result ?? null };
  });
}

const add = (into, usage) => {
  for (const key of ['cached_input_tokens', 'cache_write_input_tokens', 'uncached_input_tokens', 'output_tokens', 'total_tokens']) {
    into[key] = (into[key] ?? 0) + (usage?.[key] ?? 0);
  }
};

// One row per UTC day: prompts, requests, tokens by class and the API-equivalent USD of every request. A prompt's
// cost is its main agent's requests plus its subagents'; usd is null when any request has no approved rate card.
export function report(repo, { projects = claudeProjects(), store = telemetryStore() } = {}) {
  const cards = loadRateCards(store).filter((card) => card.provider === 'anthropic');
  const days = new Map();
  for (const dir of transcriptDirs(repo, projects)) {
    for (const file of fs.readdirSync(dir).filter((name) => name.endsWith('.jsonl'))) {
      for (const { document, invocations } of claudeRecords({ transcriptPath: path.join(dir, file), cards })) {
        if (!document.requests) continue;
        const day = (document.started ?? '').slice(0, 10) || 'unknown';
        const row = days.get(day) ?? { day, prompts: 0, requests: 0, usage: {}, usd: 0, unpriced: 0 };
        row.prompts++;
        row.requests += document.requests;
        add(row.usage, document.usage);
        for (const scope of [document, ...invocations.filter((item) => item.kind === 'agent')]) {
          if (scope !== document) { row.requests += Object.values(scope.modelUsage ?? {}).reduce((n, m) => n + m.requests, 0); add(row.usage, scope.exclusiveUsage); }
          if (Object.keys(scope.modelUsage ?? {}).length === 0) continue;
          if (scope.estimatedCost === null || scope.currency !== 'USD') row.unpriced++;
          else row.usd += scope.estimatedCost;
        }
        days.set(day, row);
      }
    }
  }
  return [...days.values()].sort((a, b) => a.day.localeCompare(b.day)).map((row) => ({ ...row, usd: row.unpriced ? null : row.usd }));
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  const [command, repoArg] = process.argv.slice(2);
  if (command === 'hook') {
    try {
      const self = fs.realpathSync(new URL('../../', import.meta.url));
      hook(JSON.parse(fs.readFileSync(0, 'utf8')), { self: repositoryRoot(self) });
    } catch {
      const { countCaptureFailure } = await import('./capture-prompt.mjs');
      countCaptureFailure('external-capture-failed', telemetryStore(), 'claude-code');
    }
    process.exit(0);
  }
  if (!['backfill', 'report'].includes(command) || !repoArg) {
    console.error('Usage: capture-external.mjs hook | backfill <repo> | report <repo> [--json]');
    process.exit(2);
  }
  const repo = repositoryRoot(repoArg);
  if (command === 'backfill') {
    const runs = backfill(repo);
    console.log(`Backfilled ${runs.filter((run) => run.ok).length}/${runs.length} transcript folders into ${path.basename(repo)}.`);
    process.exit(runs.every((run) => run.ok) ? 0 : 3);
  }
  const rows = report(repo);
  if (process.argv.includes('--json')) console.log(JSON.stringify(rows, null, 2));
  else {
    const fmt = (n) => n.toLocaleString('en-GB');
    for (const row of rows) {
      console.log(`${row.day}  ${String(row.prompts).padStart(3)} prompts  ${String(row.requests).padStart(5)} requests  `
        + `${fmt(row.usage.total_tokens ?? 0).padStart(13)} tokens  ${row.usd === null ? 'USD n/a' : '$' + row.usd.toFixed(2)}`);
    }
    const usd = rows.some((row) => row.usd === null) ? null : rows.reduce((n, row) => n + row.usd, 0);
    console.log(`Total: ${rows.reduce((n, r) => n + r.prompts, 0)} prompts, ${usd === null ? 'USD incomplete' : '$' + usd.toFixed(2) + ' API-equivalent'}`);
  }
}
