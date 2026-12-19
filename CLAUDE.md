@AGENTS.md

## Claude Code notes

- Use Node 24 from `.nvmrc` for Factory scripts and tests. The default shell Node may lack `node:sqlite`:
  `export PATH="$HOME/.nvm/versions/node/v$(cat .nvmrc)/bin:$PATH"`.
- Project hooks in `.claude/settings.json` capture Claude Code prompts into the private Factory ledger through
  `scripts/factory/run-node.sh` and `scripts/factory/capture-claude.mjs`. They run asynchronously, write nothing to
  stdout and never call a model. Check them with `npm run factory:capture:health`.
- Private planning material is never copied into Git.
- Private telemetry, receipts and reports stay under `~/.software-factory/`.
