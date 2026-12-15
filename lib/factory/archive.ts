import snapshot from '@/content/factory/archive-v1.json';

export type ArchiveMeasures = {
  count: number;
  measured: number;
  tokens: number;
  timed: number;
  milliseconds: number;
  completed: number;
  failed: number;
  interrupted: number;
};
export type ArchiveDay = ArchiveMeasures & { day: string };
export const archive = snapshot;

export function archiveTotals(rows: ArchiveMeasures[]): ArchiveMeasures {
  return rows.reduce((total, row) => ({
    count: total.count + row.count,
    measured: total.measured + row.measured,
    tokens: total.tokens + row.tokens,
    timed: total.timed + row.timed,
    milliseconds: total.milliseconds + row.milliseconds,
    completed: total.completed + row.completed,
    failed: total.failed + row.failed,
    interrupted: total.interrupted + row.interrupted,
  }), { count: 0, measured: 0, tokens: 0, timed: 0, milliseconds: 0, completed: 0, failed: 0, interrupted: 0 });
}

export const primaryArchiveDays = archive.days.filter(({ lane }) => lane === 'root');
export const archiveRoot = archiveTotals(primaryArchiveDays);
export const archiveDelegates = archiveTotals(archive.days.filter((row) => row.lane === 'delegate'));
export const archiveCapabilities = new Map<string, ArchiveDay[]>();
for (const row of archive.capabilities) {
  const rows = archiveCapabilities.get(row.capability) ?? [];
  rows.push(row);
  archiveCapabilities.set(row.capability, rows);
}
