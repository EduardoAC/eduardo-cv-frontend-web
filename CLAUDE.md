@AGENTS.md

## Claude Code notes

- Use the Node version in `.nvmrc` for Factory scripts and tests. The default shell Node may lack `node:sqlite`:
  `export PATH="$HOME/.nvm/versions/node/v$(cat .nvmrc)/bin:$PATH"`.
- Private planning material, telemetry and reports never go into Git.
