import { describe, expect, it } from 'vitest';
import {
  countdown,
  googleCalendarUrl,
  icsFile,
  shortWhen,
  suggestedStart,
  upcomingPlans,
  whenText,
} from '@/lib/calendar';
import { safeNext } from '@/lib/safe-next';

const idea = {
  id: 'abc',
  title: 'Omakase, Marylebone',
  note: 'Tiny counter',
  location: 'Marylebone; London',
  plan_note: 'Booked',
  url: null,
};
const start = new Date('2026-12-05T19:30:00Z');

describe('calendar links', () => {
  it('builds a Google Calendar link for three hours', () => {
    const u = new URL(googleCalendarUrl(idea, start));
    expect(u.hostname).toBe('calendar.google.com');
    expect(u.searchParams.get('text')).toBe('Date night: Omakase, Marylebone');
    expect(u.searchParams.get('dates')).toBe('20261205T193000Z/20261205T223000Z');
    expect(u.searchParams.get('location')).toBe('Marylebone; London');
  });
  it('builds a valid .ics file with escaped text and a reminder', () => {
    const ics = icsFile(idea, start, new Date('2026-11-27T12:00:00Z'));
    expect(ics).toContain('DTSTART:20261205T193000Z');
    expect(ics).toContain('SUMMARY:Date night: Omakase\\, Marylebone');
    expect(ics).toContain(String.raw`LOCATION:Marylebone\; London`);
    expect(ics).toContain('TRIGGER:-PT3H');
    expect(ics.split('\r\n').filter((l) => l === 'BEGIN:VEVENT')).toHaveLength(1);
    expect(ics.endsWith('END:VCALENDAR\r\n')).toBe(true);
  });
});

describe('friendly times', () => {
  it('formats dates the British way', () => {
    const d = new Date(2026, 11, 5, 19, 30);
    expect(whenText(d)).toBe('Saturday 5 December at 7.30pm');
    expect(shortWhen(new Date(2026, 11, 5, 12, 0))).toBe('Sat 5 Dec, 12pm');
  });
  it('counts down by calendar day', () => {
    const now = new Date(2026, 10, 27, 18, 0);
    expect(countdown(new Date(2026, 10, 27, 20, 0), now)).toBe('tonight');
    expect(countdown(new Date(2026, 10, 28, 20, 0), now)).toBe('tomorrow');
    expect(countdown(new Date(2026, 11, 5, 20, 0), now)).toBe('in 8 days');
    expect(countdown(new Date(2026, 11, 25, 20, 0), now)).toBe('in 4 weeks');
  });
  it('suggests next Saturday evening', () => {
    const s = suggestedStart(new Date(2026, 10, 27, 18, 0)); // a Friday
    expect([s.getDay(), s.getDate(), s.getHours(), s.getMinutes()]).toEqual([6, 28, 19, 30]);
  });
});

describe('upcomingPlans', () => {
  it('finds the next date and any that have passed', () => {
    const now = new Date('2026-11-27T12:00:00Z');
    const ideas = [
      { id: 'a', planned_for: '2026-12-10T19:00:00Z', done: false },
      { id: 'b', planned_for: '2026-12-01T19:00:00Z', done: false },
      { id: 'c', planned_for: '2026-11-20T19:00:00Z', done: false },
      { id: 'd', planned_for: '2026-11-29T19:00:00Z', done: true },
      { id: 'e', planned_for: null, done: false },
    ];
    const { next, overdue } = upcomingPlans(ideas, now);
    expect(next?.idea.id).toBe('b');
    expect(overdue.map((o) => o.idea.id)).toEqual(['c']);
  });
});

describe('safeNext', () => {
  it('only allows paths on this site', () => {
    expect(safeNext('/invite/ABCD2345')).toBe('/invite/ABCD2345');
    expect(safeNext('https://evil.com')).toBe('/');
    expect(safeNext('//evil.com')).toBe('/');
    expect(safeNext('/\\evil.com')).toBe('/');
    expect(safeNext(null, '/welcome')).toBe('/welcome');
  });
});
