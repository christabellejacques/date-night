// Calendar helpers for "Plan it": a Google Calendar link, an .ics file for Apple/Outlook, and friendly times.
import type { Idea } from './types';

export const DATE_LENGTH_HOURS = 3;

type Plannable = Pick<Idea, 'title' | 'note' | 'location' | 'plan_note' | 'url'>;

const stamp = (d: Date) =>
  d
    .toISOString()
    .replace(/[-:]/g, '')
    .replace(/\.\d{3}/, '');
const endOf = (start: Date) => new Date(start.getTime() + DATE_LENGTH_HOURS * 3600_000);

function details(idea: Plannable): string {
  return [idea.plan_note, idea.note, idea.url ? `Link: ${idea.url}` : '', 'Planned with Our Date Nights']
    .filter(Boolean)
    .join('\n\n');
}

export function googleCalendarUrl(idea: Plannable, start: Date): string {
  const p = new URLSearchParams({
    action: 'TEMPLATE',
    text: `Date night: ${idea.title}`,
    dates: `${stamp(start)}/${stamp(endOf(start))}`,
    details: details(idea),
  });
  if (idea.location) p.set('location', idea.location);
  return `https://calendar.google.com/calendar/render?${p.toString()}`;
}

/** Escapes text for an .ics file (RFC 5545). */
const icsText = (s: string) =>
  s
    .replace(/\\/g, '\\\\')
    .replace(/\n/g, '\\n')
    .replace(/([,;])/g, '\\$1');

export function icsFile(idea: Plannable & { id: string }, start: Date, now = new Date()): string {
  const lines = [
    'BEGIN:VCALENDAR',
    'VERSION:2.0',
    'PRODID:-//Our Date Nights//EN',
    'CALSCALE:GREGORIAN',
    'METHOD:PUBLISH',
    'BEGIN:VEVENT',
    `UID:${idea.id}@our-date-nights`,
    `DTSTAMP:${stamp(now)}`,
    `DTSTART:${stamp(start)}`,
    `DTEND:${stamp(endOf(start))}`,
    `SUMMARY:${icsText(`Date night: ${idea.title}`)}`,
    `DESCRIPTION:${icsText(details(idea))}`,
    ...(idea.location ? [`LOCATION:${icsText(idea.location)}`] : []),
    'BEGIN:VALARM',
    'TRIGGER:-PT3H',
    'ACTION:DISPLAY',
    `DESCRIPTION:${icsText(`Date night tonight: ${idea.title}`)}`,
    'END:VALARM',
    'END:VEVENT',
    'END:VCALENDAR',
  ];
  return lines.join('\r\n') + '\r\n';
}

/** Saves an .ics file so it opens in Apple Calendar, Outlook and others. */
export function downloadIcs(idea: Plannable & { id: string }, start: Date) {
  const blob = new Blob([icsFile(idea, start)], { type: 'text/calendar;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `date-night-${idea.title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .slice(0, 40)}.ics`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** "Saturday 6 December at 7.30pm" */
export function whenText(d: Date): string {
  const day = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }).format(d);
  const h = d.getHours();
  const m = d.getMinutes();
  const time = `${h % 12 || 12}${m ? `.${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`;
  return `${day} at ${time}`;
}

/** "Sat 6 Dec, 7.30pm" */
export function shortWhen(d: Date): string {
  const day = new Intl.DateTimeFormat('en-GB', { weekday: 'short', day: 'numeric', month: 'short' }).format(d);
  const h = d.getHours();
  const m = d.getMinutes();
  return `${day}, ${h % 12 || 12}${m ? `.${String(m).padStart(2, '0')}` : ''}${h < 12 ? 'am' : 'pm'}`;
}

/** "tonight", "tomorrow", "in 8 days", "in 3 weeks" (by calendar day). */
export function countdown(d: Date, now = new Date()): string {
  const dayStart = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const days = Math.round((dayStart(d) - dayStart(now)) / 86_400_000);
  if (days <= 0) return d.getHours() >= 17 ? 'tonight' : 'today';
  if (days === 1) return 'tomorrow';
  if (days < 14) return `in ${days} days`;
  if (days < 60) return `in ${Math.round(days / 7)} weeks`;
  return `in ${Math.round(days / 30)} months`;
}

/** The next Saturday at 7.30pm, as a value for <input type="datetime-local">-style fields. */
export function suggestedStart(now = new Date()): Date {
  const d = new Date(now);
  const add = (6 - d.getDay() + 7) % 7 || 7;
  d.setDate(d.getDate() + add);
  d.setHours(19, 30, 0, 0);
  return d;
}

/** Date → "2026-12-06" and "19:30" in local time, for date and time inputs. */
export function toInputs(d: Date): { date: string; time: string } {
  const pad = (n: number) => String(n).padStart(2, '0');
  return {
    date: `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`,
    time: `${pad(d.getHours())}:${pad(d.getMinutes())}`,
  };
}

/** Ideas that are planned and not done yet, soonest first. Dates more than 12 hours past count as "did you go?". */
export function upcomingPlans<T extends Pick<Idea, 'planned_for' | 'done'>>(ideas: T[], now = new Date()) {
  const planned = ideas
    .filter((x) => x.planned_for && !x.done)
    .map((x) => ({ idea: x, at: new Date(x.planned_for!) }))
    .sort((a, b) => +a.at - +b.at);
  const cutoff = now.getTime() - 12 * 3600_000;
  return {
    next: planned.find((p) => +p.at >= cutoff) ?? null,
    overdue: planned.filter((p) => +p.at < cutoff),
  };
}
