import { mkdirSync, writeFileSync, readFileSync, existsSync } from 'node:fs';

const events = [
  'SessionStart',
  'SessionEnd',
  'UserPromptSubmit',
  'PreModelRequest',
  'PostModelRequest',
  'PreToolUse',
  'PostToolUse',
  'SubagentStart',
  'SubagentStop',
  'PermissionRequest',
  'PreCompact',
  'PostCompact',
  'Stop',
  'Interrupt',
];

const command = [
  process.execPath,
  '"$(git rev-parse --show-toplevel)/scripts/factory/capture-prompt.mjs"',
].join(' ');

const file = '.codex/hooks.json';

const config = existsSync(file)
  ? JSON.parse(readFileSync(file, 'utf8'))
  : { hooks: {} };

config.hooks ??= {};

for (const event of events) {
  if (config.hooks[event]?.length) continue;

  config.hooks[event] = [{
    hooks: [{
      type: 'command',
      command,
      timeout: ['Interrupt', 'SessionEnd'].includes(event)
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