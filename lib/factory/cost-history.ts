export type Period = 'execution' | 'day' | 'week' | 'month';
export type Metric = 'average' | 'total' | 'duration' | 'estimate';
export type CostRow = {
  id: string;
  date: string;
  at?: string;
  title: string;
  href: string;
  measured: boolean;
  tokens: number | null;
  seconds: number | null;
  estimate: { amount: number; currency: string } | null;
};

export function periodStart(day: string, period: Period) {
  if (period === 'month') return day.slice(0, 7) + '-01';
  if (period !== 'week') return day;
  const date = new Date(day + 'T00:00:00Z');
  date.setUTCDate(date.getUTCDate() - (date.getUTCDay() + 6) % 7);
  return date.toISOString().slice(0, 10);
}

export function summarize(rows: CostRow[], metric: Metric) {
  const eligible = rows.length;
  const complete = rows.filter((row) => row.measured && row.tokens !== null);
  const priced = complete.filter((row) => row.estimate !== null);
  const timed = rows.filter((row) => row.seconds !== null);
  const tokens = complete.length ? complete.reduce((total, row) => total + (row.tokens ?? 0), 0) : null;
  const partialCount = rows.filter((row) => !row.measured && row.tokens !== null).length;
  const currencies = new Set(priced.map((row) => row.estimate?.currency));
  const currency = currencies.size === 1 ? priced[0].estimate?.currency ?? null : null;
  const duration = timed.length ? timed.reduce((total, row) => total + (row.seconds ?? 0), 0) / timed.length : null;
  const estimate = currency
    ? priced.reduce((total, row) => total + (row.estimate?.amount ?? 0), 0) / priced.length : null;
  const value = metric === 'duration' ? duration : metric === 'estimate' ? estimate
    : metric === 'total' || tokens === null ? tokens : tokens / complete.length;
  const measured = metric === 'duration' ? timed.length : metric === 'estimate' ? priced.length : complete.length;
  return { value, currency: metric === 'estimate' ? currency : null, measured, eligible, tokens, partialCount };
}

export function buckets(rows: CostRow[], period: Period, metric: Metric) {
  const groups = new Map<string, { label: string; date: string; at: string; rows: CostRow[] }>();
  for (const row of rows) {
    const date = periodStart(row.date, period);
    const key = period === 'execution' ? row.id : date;
    const group = groups.get(key) ?? { label: period === 'execution' ? row.title
      : period === 'month' ? date.slice(0, 7) : date, date, at: period === 'execution' ? row.at ?? date : date, rows: [] };
    group.rows.push(row);
    groups.set(key, group);
  }
  return Array.from(groups.entries()).sort(([a, left], [b, right]) => left.at.localeCompare(right.at) || a.localeCompare(b))
    .map(([key, group]) => ({ key, date: group.date, label: group.label, ...summarize(group.rows, metric) }));
}
