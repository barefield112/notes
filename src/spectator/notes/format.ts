import { startOfDay } from '../../domain/scene';

const DAY = 86_400_000;

/** Date shown on a note row: time today, "Yesterday", weekday this week, else short date. */
export function rowDate(ts: number, now: number, locale?: string): string {
  const diff = Math.round((startOfDay(now) - startOfDay(ts)) / DAY);
  const d = new Date(ts);
  if (diff <= 0) return new Intl.DateTimeFormat(locale, { hour: 'numeric', minute: '2-digit' }).format(d);
  if (diff === 1) return 'Yesterday';
  if (diff < 7) return new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(d);
  return new Intl.DateTimeFormat(locale, { month: 'numeric', day: 'numeric', year: '2-digit' }).format(d);
}

/** Date shown above the title of an open note (revealed by scrolling to the top). */
export function noteHeaderDate(ts: number, locale?: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeStyle: 'short' }).format(new Date(ts));
}
