const formatter = new Intl.DateTimeFormat('sv-SE', {
  timeZone: 'America/Fortaleza',
  year: 'numeric',
  month: '2-digit',
  day: '2-digit',
});

export const localDate = (date = new Date()) => formatter.format(date);

export function shiftMonths(isoDate: string, offset: number) {
  const date = new Date(isoDate + 'T00:00:00Z');
  const dayOfMonth = date.getUTCDate();
  date.setUTCDate(1);
  date.setUTCMonth(date.getUTCMonth() + offset);
  const lastDay = new Date(date);
  lastDay.setUTCMonth(lastDay.getUTCMonth() + 1, 0);
  date.setUTCDate(Math.min(dayOfMonth, lastDay.getUTCDate()));
  return date.toISOString().slice(0,10);
}

export function dateRange(preset: 'month' | 'semester', now = new Date()) {
  const to = localDate(now);
  const start = new Date(to + 'T00:00:00Z');
  start.setUTCDate(start.getUTCDate() - 29);
  return { from: preset === 'semester' ? shiftMonths(to, -6) : start.toISOString().slice(0,10), to };
}
