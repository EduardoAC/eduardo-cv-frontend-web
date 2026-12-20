// Minimal JSON Schema (2020-12 subset) validator for the package contract. No dependencies.
// Supports: $ref (#/$defs/...), anyOf, oneOf, type, const, enum, required, properties, additionalProperties,
// propertyNames, items, prefixItems, minItems, minimum, minLength, pattern.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

export const contractDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../contract');

export function loadSchema(name, version = 'v1') {
  return JSON.parse(fs.readFileSync(path.join(contractDir, `${name}.${version}.schema.json`), 'utf8'));
}

const typeOf = (value) => value === null ? 'null' : Array.isArray(value) ? 'array'
  : Number.isInteger(value) ? 'integer' : typeof value;
const matches = (type, value) => type === typeOf(value) || (type === 'number' && typeOf(value) === 'integer');

function resolve(root, ref) {
  if (!ref.startsWith('#/')) throw Error(`Unsupported $ref ${ref}`);
  return ref.slice(2).split('/').reduce((node, key) => node?.[key], root);
}

export function validate(schema, value, root = schema, at = '$', errors = []) {
  if (schema === true) return errors;
  if (schema === false) { errors.push(`${at}: not allowed`); return errors; }
  if (schema.$ref) return validate(resolve(root, schema.$ref), value, root, at, errors);
  for (const key of ['anyOf', 'oneOf']) {
    if (!schema[key]) continue;
    const passing = schema[key].filter((option) => !validate(option, value, root, at).length).length;
    if (key === 'anyOf' ? passing < 1 : passing !== 1) errors.push(`${at}: ${passing} of ${key} match`);
  }
  if (schema.type) {
    const types = [schema.type].flat();
    if (!types.some((type) => matches(type, value))) { errors.push(`${at}: expected ${types.join('|')}`); return errors; }
  }
  if ('const' in schema && JSON.stringify(schema.const) !== JSON.stringify(value)) errors.push(`${at}: expected ${JSON.stringify(schema.const)}`);
  if (schema.enum && !schema.enum.some((option) => JSON.stringify(option) === JSON.stringify(value))) {
    errors.push(`${at}: ${JSON.stringify(value)} not in enum`);
  }
  if (typeof value === 'number' && schema.minimum !== undefined && value < schema.minimum) errors.push(`${at}: below ${schema.minimum}`);
  if (typeof value === 'string') {
    if (schema.minLength !== undefined && value.length < schema.minLength) errors.push(`${at}: too short`);
    if (schema.pattern && !new RegExp(schema.pattern, 'u').test(value)) errors.push(`${at}: does not match ${schema.pattern}`);
  }
  if (Array.isArray(value)) {
    if (schema.minItems !== undefined && value.length < schema.minItems) errors.push(`${at}: fewer than ${schema.minItems} items`);
    const prefix = schema.prefixItems ?? [];
    value.forEach((item, i) => {
      const itemSchema = i < prefix.length ? prefix[i] : schema.items;
      if (itemSchema !== undefined) validate(itemSchema, item, root, `${at}[${i}]`, errors);
    });
  }
  if (typeOf(value) === 'object') {
    for (const key of schema.required ?? []) if (!(key in value)) errors.push(`${at}: missing ${key}`);
    for (const [key, item] of Object.entries(value)) {
      if (schema.propertyNames) validate(schema.propertyNames, key, root, `${at}.${key}(name)`, errors);
      if (schema.properties && key in schema.properties) validate(schema.properties[key], item, root, `${at}.${key}`, errors);
      else if (schema.additionalProperties !== undefined) validate(schema.additionalProperties, item, root, `${at}.${key}`, errors);
    }
  }
  return errors;
}

// Validate against a named definition of a schema, e.g. validateDef(facts, 'fixture', doc).
export const validateDef = (schema, def, value) => validate({ $ref: `#/$defs/${def}` }, value, schema);
