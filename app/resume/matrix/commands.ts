import { AUTHOR_NAME } from '@/lib/identity';
import { slug } from '../roleText';
import { type Building, tenure, yearOf } from './cityModel';

// The terminal's commands. Pure: they read the city and return what to print and where to fly.

export type CommandKind = 'empty' | 'help' | 'list' | 'whoami' | 'show' | 'year' | 'clear' | 'exit' | 'unknown';

export interface CommandResult {
  kind: CommandKind;
  lines: string[];
  // Buildings to highlight; the camera flies to the first.
  focus: string[];
}

const HELP = [
  'Commands:',
  '  <company>   fly to a company or school, e.g. zalando',
  '  <year>      every role active that year, e.g. 2016',
  '  ls          list every building',
  '  education   list the schools',
  '  whoami      who you are',
  '  clear       clear the screen',
  '  exit        back to the resume',
];

export const COMMANDS = ['help', 'ls', 'education', 'whoami', 'clear', 'exit'];

const EXIT = new Set(['exit', 'quit', 'logout']);
// Verbs a visitor may put before a name, as in "cd zalando".
const VERBS = new Set(['cd', 'open', 'ssh', 'goto', 'go', 'show', 'cat']);
const MIN_PREFIX = 2;

// Most recent first, so the camera lands on the latest match.
const byRecency = (a: Building, b: Building) => b.start - a.start;

export function range(building: Building) {
  return `${building.startDate} to ${building.endDate} (${tenure(building.months)})`;
}

// The record a building prints: the terminal types it, and the building's facades carry it.
export function describe(building: Building) {
  return [
    `ACCESS GRANTED: ${building.company.toUpperCase()}`,
    building.position,
    range(building),
    ...building.summary.map((line) => `- ${line}`),
    ...(building.technologies.length ? [`Technologies: ${building.technologies.join(', ')}`] : []),
  ];
}

// No column padding: on a phone the terminal wraps, and padded columns break apart.
function listing(buildings: Building[]) {
  return buildings.map(({ handle, company }) => `  ${handle}: ${company}`);
}

// Buildings whose names match what was typed: an exact alias wins; otherwise any alias, or any
// word inside one, that starts with it.
export function findBuildings(query: string, city: Building[]): Building[] {
  const typed = slug(query);
  if (!typed) return [];
  const exact = city.filter(({ aliases }) => aliases.includes(typed));
  if (exact.length) return exact.sort(byRecency);
  if (typed.length < MIN_PREFIX) return [];
  return city
    .filter(({ aliases }) => aliases.some((alias) => alias.startsWith(typed) || alias.includes(`-${typed}`)))
    .sort(byRecency);
}

export function activeIn(year: number, city: Building[]) {
  return city.filter((building) => yearOf(building.start) <= year && year <= yearOf(building.end)).sort(byRecency);
}

const result = (kind: CommandKind, lines: string[], focus: string[] = []): CommandResult => ({ kind, lines, focus });

export function runCommand(input: string, city: Building[]): CommandResult {
  const words = input.trim().split(/\s+/).filter(Boolean);
  if (!words.length) return result('empty', []);
  const [first, ...rest] = words;
  const command = first.toLowerCase();

  if (command === 'help' || command === '?') return result('help', HELP);
  if (command === 'clear' || command === 'cls') return result('clear', []);
  if (EXIT.has(command)) return result('exit', ['Connection closed.']);
  if (command === 'whoami') return result('whoami', [`guest, reading the resume of ${AUTHOR_NAME}.`]);
  if (command === 'ls' || command === 'dir') {
    return result('list', [`${city.length} buildings:`, ...listing(city)], city.map(({ id }) => id));
  }
  if (command === 'education') {
    const schools = city.filter(({ district }) => district === 'education');
    return result('list', [`${schools.length} schools:`, ...listing(schools)], schools.map(({ id }) => id));
  }

  const query = (VERBS.has(command) && rest.length ? rest : words).join(' ');

  if (/^\d{4}$/.test(query)) {
    const year = Number(query);
    const active = activeIn(year, city);
    if (!active.length) {
      const years = city.flatMap(({ start, end }) => [yearOf(start), yearOf(end)]);
      return result('unknown', [`No records for ${year}. Try a year from ${Math.min(...years)} to ${Math.max(...years)}.`]);
    }
    return result(
      'year',
      [
        `${active.length} ${active.length === 1 ? 'record' : 'records'} active in ${year}:`,
        ...active.map((building) => `  ${building.company}, ${building.position} (${building.startDate} to ${building.endDate})`),
      ],
      active.map(({ id }) => id),
    );
  }

  const matches = findBuildings(query, city);
  if (!matches.length) {
    return result('unknown', [`ACCESS DENIED: "${query}" is not a known system. Type help for commands.`]);
  }
  return result(
    'show',
    matches.flatMap((building, index) => [...(index ? [''] : []), ...describe(building)]),
    matches.map(({ id }) => id),
  );
}

// Tab completion: commands and building handles that start with the last word typed.
export function complete(input: string, city: Building[]): string[] {
  const words = input.trimStart().split(/\s+/);
  const last = (words[words.length - 1] ?? '').toLowerCase();
  const names = words.length > 1 ? city.map(({ handle }) => handle) : [...COMMANDS, ...city.map(({ handle }) => handle)];
  return last ? names.filter((name) => name.startsWith(last)) : [];
}
