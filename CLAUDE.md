@AGENTS.md

## Claude Code notes

- Use Node 24 from `.nvmrc` for Factory scripts and tests. The default shell Node may lack `node:sqlite`:
  `export PATH="$HOME/.nvm/versions/node/v$(cat .nvmrc)/bin:$PATH"`.
- Private planning material, telemetry and reports never go into Git.
