// Skill-load signals and phase markers from the project config (project-config v1.1: skills, phases), shared by
// the adapters. A tool call's input is matched in memory, as JSON text; only the skill or phase name is kept.
const safeName = /^[\w:.@/-]{1,80}$/;

// The skill a call loads: { skill, marker } (marker: the result must start with it), or null.
export function skillSignal(rules, name, input) {
  const text = JSON.stringify(input ?? {});
  for (const rule of rules.skills ?? []) {
    if (!rule.tools.includes(name)) continue;
    const skill = rule.regex.exec(text)?.[1];
    if (skill && safeName.test(skill)) return { skill, marker: rule.marker ?? null };
  }
  return null;
}

// The phase a call opens, or null.
export function phaseSignal(rules, name, input) {
  const text = JSON.stringify(input ?? {});
  return (rules.phases ?? []).find((rule) => rule.tools.includes(name) && rule.regex.test(text))?.phase ?? null;
}

// A loader's result confirms the load when it starts with the marker (at the start of a line for clients that
// frame command output with a header of their own).
export const markerShown = (text, marker, { anyLine = false } = {}) => typeof text === 'string'
  && (text.startsWith(marker) || (anyLine && text.includes(`\n${marker}`)));

// The tags a skill node and the calls in its activity window carry. The skill node's own cost is its load and
// carry (exact attribution); the calls that follow it are an approximate window.
export const skillNodeTags = (skill) => ({ skill, skillCost: 'exact' });
export const skillWindowTags = (skill) => ({ skill, skillWindow: 'approximate' });
