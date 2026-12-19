import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';

// Only these events are read. Tool, agent and request attribution comes from the native rollouts at Stop.
const events = ['UserPromptSubmit', 'Stop', 'Interrupt', 'SubagentStop'];

// The launcher resolves a Node runtime with node:sqlite and never blocks the agent.
// "|| true" keeps the hook at exit 0 where the launcher is absent, for example in a submodule.
const command = 'sh "$(git rev-parse --show-toplevel)/scripts/factory/run-node.sh" scripts/factory/capture-prompt.mjs || true';
const ours = (group) => (group?.hooks ?? []).some((hook) => String(hook?.command ?? '').includes('scripts/factory/capture-prompt.mjs'));

const file = '.codex/hooks.json';

const config = existsSync(file)
  ? JSON.parse(readFileSync(file, 'utf8'))
  : { hooks: {} };

// Replace only the Factory capture hooks and keep any other hooks the owner registered.
config.hooks ??= {};
for (const [event, groups] of Object.entries(config.hooks)) {
  const kept = Array.isArray(groups) ? groups.filter((group) => !ours(group)) : groups;
  if (Array.isArray(kept) && kept.length === 0) delete config.hooks[event];
  else config.hooks[event] = kept;
}

for (const event of events) {
  config.hooks[event] = [...(config.hooks[event] ?? []), {
    hooks: [{
      type: 'command',
      command,
      timeout: event === 'Interrupt'
        ? 3
        : 10,
    }],
  }];
}

mkdirSync('.codex', { recursive: true });

writeFileSync(
  file,
  JSON.stringify(config, null, 2) + '\n',
);