import type { Experience } from '../data';
import { firstStatement, roleId, slug } from '../roleText';

// The Resume city: every employer and school is one building. Height follows tenure (owner decision,
// 1 January 2027, for this experiment only); placement is an evenly spaced grid in Resume order, so
// nothing in the layout reads as a time axis or a gap between roles.

export type District = 'work' | 'education';

export interface Building {
  // Unique in the city; matches the role's anchor on the Resume page, with a year added for repeats.
  id: string;
  // The short name the terminal accepts and completes, such as "zalando" or "ulpgc-2009".
  handle: string;
  // Every slug a visitor may type to reach this building.
  aliases: string[];
  company: string;
  // Plain text: stored positions may carry a link.
  position: string;
  startDate: string;
  endDate: string;
  current: boolean;
  // Months counted from year 0, so a range can be compared without dates.
  start: number;
  end: number;
  months: number;
  height: number;
  // Work held alongside employment, such as mentoring: a lower annex rather than a tower.
  annex: boolean;
  district: District;
  // Grid position on the ground plane, in scene units.
  x: number;
  z: number;
  summary: string[];
  technologies: string[];
}

// Short names for companies whose full slug is too long to type.
const HANDLES: Record<string, string> = {
  'super-formerly-happening-superbet': 'super',
  'the-mentoring-club-adplist-org': 'mentoring',
  'university-of-las-palmas-de-gran-canaria': 'ulpgc',
  'rey-juan-carlos-university': 'urjc',
  'time-inc-uk': 'timeinc',
};

const MONTHS = ['january', 'february', 'march', 'april', 'may', 'june', 'july', 'august', 'september', 'october', 'november', 'december'];

export const COLUMNS = 4;
export const SPACING = 6;
const MIN_HEIGHT = 3;
const HEIGHT_PER_MONTH = 0.18;
const MAX_HEIGHT = 14;
const ANNEX_SCALE = 0.5;

// "March 2025" becomes a month index; "Present" is the month of `now`.
export function parseMonth(label: string, now: Date): number {
  if (label.trim().toLowerCase() === 'present') return now.getFullYear() * 12 + now.getMonth();
  const match = label.trim().toLowerCase().match(/^([a-z]+)\s+(\d{4})$/);
  const month = match ? MONTHS.indexOf(match[1]) : -1;
  if (!match || month === -1) throw new Error(`Unrecognised Resume date: ${label}`);
  return Number(match[2]) * 12 + month;
}

export const yearOf = (monthIndex: number) => Math.floor(monthIndex / 12);

export function heightFor(months: number) {
  return Math.min(MAX_HEIGHT, MIN_HEIGHT + months * HEIGHT_PER_MONTH);
}

const plain = (html: string) => html.replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();

// Names a visitor may type: the handle, the full slug and each name inside it, such as
// "happening" and "superbet" in "Super (formerly Happening/Superbet)".
function aliasesFor(company: string, handle: string) {
  const parts = company
    .replace(/\bformerly\b/gi, ' ')
    .split(/[()/&,]/)
    .map((part) => slug(part))
    .filter((part) => part.length > 1);
  return [...new Set([handle, slug(company), ...parts])];
}

function place(index: number, rowOffset: number) {
  const column = index % COLUMNS;
  const row = Math.floor(index / COLUMNS) + rowOffset;
  return { x: (column - (COLUMNS - 1) / 2) * SPACING, z: -row * SPACING };
}

export function buildCity(records: Experience[], now = new Date()): Building[] {
  const seen = new Map<string, number>();
  for (const record of records) {
    const id = roleId(record);
    seen.set(id, (seen.get(id) ?? 0) + 1);
  }

  const work = records.filter((record) => !record.education);
  const studies = records.filter((record) => record.education);
  // Education sits one empty row beyond the last work row.
  const educationOffset = Math.ceil(work.length / COLUMNS) + 1;

  const toBuilding = (record: Experience, index: number, district: District): Building => {
    const baseId = roleId(record);
    const start = parseMonth(record.startDate, now);
    const end = parseMonth(record.endDate, now);
    const repeated = (seen.get(baseId) ?? 0) > 1;
    const suffix = repeated ? `-${yearOf(start)}` : '';
    const handle = (HANDLES[baseId] ?? baseId) + suffix;
    const months = end - start + 1;
    const annex = Boolean(record.alongside);
    const summary = record.highlights?.length
      ? record.highlights
      : record.description
        ? [firstStatement(record.description)]
        : [];
    return {
      id: baseId + suffix,
      handle,
      aliases: aliasesFor(record.company, handle),
      company: record.company,
      position: plain(record.position),
      startDate: record.startDate,
      endDate: record.endDate,
      current: record.endDate === 'Present',
      start,
      end,
      months,
      height: heightFor(months) * (annex ? ANNEX_SCALE : 1),
      annex,
      district,
      ...place(index, district === 'education' ? educationOffset : 0),
      summary,
      technologies: record.technologies ?? [],
    };
  };

  return [
    ...work.map((record, index) => toBuilding(record, index, 'work')),
    ...studies.map((record, index) => toBuilding(record, index, 'education')),
  ];
}

// "2 years 1 month", for the terminal.
export function tenure(months: number) {
  const years = Math.floor(months / 12);
  const rest = months % 12;
  const part = (count: number, unit: string) => `${count} ${unit}${count === 1 ? '' : 's'}`;
  return [years && part(years, 'year'), rest && part(rest, 'month')].filter(Boolean).join(' ') || part(0, 'month');
}
