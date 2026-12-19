// Provider-scoped model registry. A model is identified by provider and label together, so a Claude
// model and an OpenAI model never share an identity. Cohorts stay keyed as provider:model.
import fs from 'node:fs';

const registry = JSON.parse(fs.readFileSync(new URL('./model-registry.json', import.meta.url), 'utf8'));
const label = /^[a-z][a-z0-9.-]{0,55}$/;
if (registry.version !== 1 || !Array.isArray(registry.models)) throw Error('Unsupported model registry.');
const seen = new Set();
for (const entry of registry.models) {
  const key = entry.provider + ':' + entry.model;
  if (!['codex', 'anthropic'].includes(entry.provider) || !label.test(entry.model) || !label.test(entry.family) || seen.has(key)) {
    throw Error('Invalid model registry entry.');
  }
  seen.add(key);
}

export const registeredModels = registry.models.map((entry) => ({ ...entry }));
export function providerModels(provider) {
  return new Set(registry.models.filter((entry) => entry.provider === provider).map((entry) => entry.model));
}
export function isRegistered(provider, model) {
  return seen.has(provider + ':' + model);
}
// A label registered only under another provider cannot be claimed by this provider's rows.
export function belongsToProvider(provider, model) {
  const owners = registry.models.filter((entry) => entry.model === model).map((entry) => entry.provider);
  return !owners.length || owners.includes(provider);
}
export function modelFamily(provider, model) {
  return registry.models.find((entry) => entry.provider === provider && entry.model === model)?.family ?? null;
}
