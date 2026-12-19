import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';

// Only these events are read. Tool, agent and request attribution comes from the native rollouts at Stop.
const events = ['UserPromptSubmit', 'Stop', 'Interrupt', 'SubagentStop'];

// The launcher resolves a Node runtime with node:sqlite and never blocks the agent.
const command = 'sh "$(git rev-parse --show-toplevel)/scripts/factory/run-node.sh" scripts/factory/capture-prompt.mjs';

const file = '.codex/hooks.json';

const config = existsSync(file)
  ? JSON.parse(readFileSync(file, 'utf8'))
  : { hooks: {} };

config.hooks = {};

for (const event of events) {
  config.hooks[event] = [{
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