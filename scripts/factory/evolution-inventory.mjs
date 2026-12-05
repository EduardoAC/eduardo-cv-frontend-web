import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const read = (file) => fs.readFileSync(root + file, 'utf8');
const slug = (value) => value.replaceAll('_', '-');
const label = (value) => value.replaceAll('-', ' ').replace(/^./, (letter) => letter.toUpperCase());
const routing = JSON.parse(read('.codex/factory/routing.json'));

const toolDefinitions = [
  ['shell', 'Shell', 'Run scoped repository commands and deterministic checks.', '.codex/factory/ENGINEERING.md'],
  ['browser', 'Browser verification', 'Inspect rendered routes at fixed viewport and theme settings.', '.agents/skills/visual-regression/SKILL.md'],
  ['collector', 'Native telemetry collector', 'Record prompt lifecycle, native response counters and tool observations in the private canonical store.', 'scripts/factory/capture-prompt.mjs'],
  ['verifier', 'Factory acceptance checks', 'Check repository outputs and validate evidence independently of prose.', '.codex/factory/VALIDATION-STRATEGY.md'],
  ['report', 'Factory telemetry report', 'Validate canonical records and project the reviewed evidence used for engineering analysis.', 'scripts/factory-telemetry.mjs'],
];
const tools = toolDefinitions.map(([slug, label, purpose, source]) => ({ kind: 'tools', slug, label, purpose, source }));

const skills = fs.readdirSync(root + '.agents/skills', { withFileTypes: true })
  .filter((entry) => entry.isDirectory() && fs.existsSync(root + '.agents/skills/' + entry.name + '/SKILL.md'))
  .map(({ name }) => {
    const source = '.agents/skills/' + name + '/SKILL.md';
    const purpose = /^description: (.+)$/m.exec(read(source))?.[1];
    if (!purpose) throw Error('Missing public skill description: ' + name);
    return { kind: 'skills', slug: name, label: label(name), purpose, source };
  });

const agents = fs.readdirSync(root + '.codex/agents')
  .filter((name) => name.endsWith('.toml'))
  .map((name) => {
    const source = '.codex/agents/' + name;
    const text = read(source);
    const definition = /^name = "([\w-]+)"$/m.exec(text)?.[1];
    const purpose = /^description = "([^"]+)"$/m.exec(text)?.[1];
    if (!definition || !purpose || !routing.agents[definition]) throw Error('Missing public agent metadata: ' + name);
    const policy = routing.agents[definition];
    return { kind: 'agents', slug: slug(definition), label: label(slug(definition)), purpose, source,
      model: policy.model, effort: policy.effort, required: policy.required_skills, conditional: policy.conditional_skills };
  });

const toolSkills = {
  browser: ['visual-regression', 'web-experience-design'],
  collector: ['software-factory'],
  report: ['software-factory'],
  shell: ['frontend-architecture'],
  verifier: ['software-factory', 'factory-outcome-audit', 'web-quality', 'speaker-content'],
};

const id = ({ kind, slug }) => kind + '/' + slug;
const entities = [...agents, ...skills, ...tools];
const ids = new Set(entities.map(id));
const edges = [];
function link(from, to, kind, source) {
  if (!ids.has(from) || !ids.has(to)) throw Error('Unknown public entity relationship: ' + from + ' -> ' + to);
  edges.push({ from, to, kind, source });
}
for (const agent of agents) {
  for (const skill of agent.required) link(id(agent), 'skills/' + skill, 'Required guidance', '.codex/factory/routing.json');
  for (const skill of agent.conditional) link(id(agent), 'skills/' + skill, 'Conditional guidance', '.codex/factory/routing.json');
}
for (const tool of tools) {
  for (const skill of toolSkills[tool.slug]) link('skills/' + skill, id(tool), 'Documented workflow', tool.source);
  // Availability follows documented reviewer guidance through the assigned skill, not observed tool use.
  for (const agent of agents.filter(({ required }) => toolSkills[tool.slug].some((skill) => required.includes(skill)))) {
    link(id(agent), id(tool), 'Available via required guidance', '.codex/factory/routing.json');
  }
}

const data = JSON.stringify({ version: '1.1.0', entities, edges }, null, 2) + '\n';
const target = root + 'content/factory/inventory-v1.1.0.json';
if (process.argv.includes('--check')) {
  if (data !== fs.readFileSync(target, 'utf8')) throw Error('Public factory inventory is stale.');
} else fs.writeFileSync(target, data);
