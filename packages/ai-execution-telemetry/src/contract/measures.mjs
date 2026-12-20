// Measure roles from facts x-measures: base, subset_of:<measure> or derived_from:<measures>. Totals sum base
// measures of one unit only, so a subset or a derived value is never counted twice.
import { loadSchema } from './validate.mjs';

const declared = loadSchema('facts', 'v1.1')['x-measures'];

export const measureRoles = Object.fromEntries(Object.entries(declared).map(([measure, { role, unit }]) => {
  const [kind, list = ''] = role.split(/:(.*)/s);
  return [measure, { kind, of: kind === 'base' ? [] : list.split(','), unit }];
}));

// Base token measures by class name (tokens.cache_write -> cache_write).
export const baseClasses = Object.fromEntries(Object.entries(measureRoles)
  .filter(([, r]) => r.kind === 'base' && r.unit === 'token').map(([measure]) => [measure, measure.replace(/^tokens\./, '')]));
export const classNames = Object.values(baseClasses);
export const isBase = (measure) => measureRoles[measure]?.kind === 'base';
export const subsetsOf = (base) => Object.entries(measureRoles).filter(([, r]) => r.kind === 'subset_of' && r.of[0] === base).map(([m]) => m);

// Adds each missing base declared partitionedBy its subsets, as the sum of the parts present (TTL parts of
// cache_write). Reasoning does not partition output, so it never implies it.
const partitions = Object.entries(declared).filter(([, d]) => d.partitionedBy).map(([base, d]) => [base, d.partitionedBy]);
// Measures that segment shares carry: bases and the parts of a partitioned base (never reasoning or derived).
export const isShared = (measure) => isBase(measure) || partitions.some(([, parts]) => parts.includes(measure));

export function withBases(values) {
  for (const [base, all] of partitions) {
    if (values[base] !== undefined) continue;
    const parts = all.filter((m) => values[m] !== undefined);
    if (parts.length) values[base] = parts.reduce((sum, m) => (sum === null || values[m] === null ? null : sum + values[m]), 0);
  }
  return values;
}
