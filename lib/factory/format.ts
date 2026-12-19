// Human-readable formats shared by the Software Factory analytics views.

const whole = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 0 });
const tenth = new Intl.NumberFormat('en-GB', { maximumFractionDigits: 1 });

// Durations read as "850 ms", "8.5 s", "2 min 59 s" or "3 h 12 min".
export function formatDuration(milliseconds: number): string {
  if (milliseconds < 1000) return whole.format(milliseconds) + ' ms';
  if (milliseconds < 60_000) return tenth.format(milliseconds / 1000) + ' s';
  const seconds = Math.round(milliseconds / 1000);
  if (seconds < 3600) {
    const rest = seconds % 60;
    return Math.floor(seconds / 60) + ' min' + (rest ? ' ' + rest + ' s' : '');
  }
  const minutes = Math.round(seconds / 60);
  const rest = minutes % 60;
  return whole.format(Math.floor(minutes / 60)) + ' h' + (rest ? ' ' + rest + ' min' : '');
}

// Negative values use a true minus sign, matching the published documentation.
export const signed = (text: string) => text.replace(/^-/, '−');
