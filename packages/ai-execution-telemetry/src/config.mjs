// Configuration: package defaults (contract/defaults.v1.json) plus an optional project file,
// .ai-execution-telemetry.json, found with --project or upward from the working directory.
// Lists append to the defaults; objects override them key by key.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { contractDir, loadSchema, validate } from './contract/validate.mjs';

export const projectFileName = '.ai-execution-telemetry.json';
export const defaultHome = () => path.join(os.homedir(), '.local', 'share', 'ai-execution-telemetry');
const readJson = (file) => JSON.parse(fs.readFileSync(file, 'utf8'));
export const loadDefaults = () => readJson(path.join(contractDir, 'defaults.v1.json'));

const configError = (message) => Object.assign(Error(message), { code: 'config' });

export function findProjectFile(start) {
  for (let dir = path.resolve(start); ; dir = path.dirname(dir)) {
    const file = path.join(dir, projectFileName);
    if (fs.existsSync(file)) return file;
    if (path.dirname(dir) === dir) return null;
  }
}

function projectFile(project, cwd) {
  if (!project) return findProjectFile(cwd);
  const target = path.resolve(cwd, project);
  const file = fs.existsSync(target) && fs.statSync(target).isDirectory() ? path.join(target, projectFileName) : target;
  if (!fs.existsSync(file)) throw configError(`No project file at ${file}`);
  return file;
}

const expand = (value, root) => value.startsWith('~/') || value === '~'
  ? path.join(os.homedir(), value.slice(1)) : path.resolve(root, value);

export function mergeConfig(defaults, project = {}) {
  const merged = { ...defaults };
  for (const [key, value] of Object.entries(project)) {
    if (key === '$schema') continue;
    if (Array.isArray(value)) merged[key] = [...(defaults[key] ?? []), ...value];
    else if (value && typeof value === 'object' && defaults[key] && typeof defaults[key] === 'object') merged[key] = { ...defaults[key], ...value };
    else merged[key] = value;
  }
  return merged;
}

// Compiled rules: the regexes the adapters, the gate and the export use.
export function compileRules(config) {
  const regex = (pattern) => { try { return new RegExp(pattern); } catch { throw configError(`Invalid pattern ${pattern}`); } };
  return {
    tools: config.telemetryTools.map((rule) => ({ ...rule, regex: regex(rule.pattern) })),
    instructions: config.instructions.map((rule) => ({ ...rule, regex: regex(rule.pattern) })),
    workPaths: config.workPaths.map(regex),
    // Matched in memory against the owner's prompt text (case-insensitive); the text is never stored.
    telemetryWorkPrompts: (config.telemetryWorkPrompts ?? []).map((pattern) => { try { return new RegExp(pattern, 'i'); } catch { throw configError(`Invalid pattern ${pattern}`); } }),
    skills: (config.skills ?? []).map((rule) => {
      const compiled = regex(rule.pattern);
      if (new RegExp(`${rule.pattern}|`).exec('').length < 2) throw configError(`Skill pattern ${rule.pattern} needs a capture group (the skill name)`);
      return { ...rule, regex: compiled };
    }),
    phases: (config.phases ?? []).map((rule) => ({ ...rule, regex: regex(rule.pattern) })),
    publicTools: config.publicTools ?? [],
    bytesPerToken: config.bytesPerToken, weights: config.weights, gate: config.gate ?? null,
  };
}

// Home: --home, then AIET_HOME, then the project's home, then ~/.local/share/ai-execution-telemetry.
// Lenient about the project file, so a hook can resolve its home even when the file is invalid.
export function resolveHome({ project = null, cwd = process.cwd(), env = process.env, home = null, file, document } = {}) {
  if (home) return path.resolve(cwd, home);
  if (env.AIET_HOME) return path.resolve(cwd, env.AIET_HOME);
  if (file === undefined) { try { file = projectFile(project, cwd); } catch { file = null; } }
  if (document === undefined) { try { document = file ? readJson(file) : {}; } catch { document = {}; } }
  return typeof document?.home === 'string' && document.home ? expand(document.home, path.dirname(file)) : defaultHome();
}

export function loadConfig({ project = null, cwd = process.cwd(), env = process.env, home = null } = {}) {
  const file = projectFile(project, cwd);
  let document = {};
  if (file) {
    try { document = readJson(file); } catch (error) { throw configError(`${file}: ${error.message}`); }
    // A v0 project file (identical shape) is read against the frozen v0 schema; a version 1 file against v1.2
    // (additive over v1.1 and v1).
    const errors = validate(loadSchema('project-config', document?.version === 0 ? 'v0' : 'v1.2'), document);
    if (errors.length) throw configError(`${file}: ${errors.slice(0, 3).join('; ')}`);
  }
  const root = file ? path.dirname(file) : path.resolve(cwd);
  const config = mergeConfig(loadDefaults(), document);
  return { home: resolveHome({ cwd, env, home, file, document }), root, projectFile: file, config, rules: compileRules(config),
    ledger: config.ledger ? expand(config.ledger.path, root) : null };
}
