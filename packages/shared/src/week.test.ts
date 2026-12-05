import fc from 'fast-check';
import { describe, expect, it } from 'vitest';
import { localDateOf, weekStartOf } from './week';

// Zones with daylight saving on either hemisphere, half-hour and 45-minute offsets, and the
// extremes of the date line (#25: the week starts on Monday in the family's time zone).
const ZONES = [
  'UTC',
  'America/Chicago',
  'America/New_York',
  'America/Los_Angeles',
  'America/St_Johns',
  'America/Sao_Paulo',
  'Europe/Warsaw',
  'Europe/London',
  'Africa/Casablanca',
  'Asia/Tehran',
  'Asia/Kolkata',
  'Asia/Kathmandu',
  'Asia/Tokyo',
  'Australia/Adelaide',
  'Australia/Lord_Howe',
  'Pacific/Chatham',
  'Pacific/Auckland',
  'Pacific/Kiritimati',
  'Pacific/Apia',
  'Pacific/Pago_Pago',
] as const;

const DAY = 86_400_000;
const instant = fc.integer({ min: Date.UTC(2000, 0, 1), max: Date.UTC(2100, 0, 1) });
const zone = fc.constantFrom(...ZONES);
const daysBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / DAY;

describe('weekStartOf', () => {
  it('is a Monday, never after the local date, at most six days before it', () => {
    fc.assert(
      fc.property(instant, zone, (t, tz) => {
        const start = weekStartOf(t, tz);
        expect(start).toMatch(/^\d{4}-\d{2}-\d{2}$/);
        expect(new Date(`${start}T00:00:00Z`).getUTCDay()).toBe(1);
        const gap = daysBetween(start, localDateOf(t, tz));
        expect(gap).toBeGreaterThanOrEqual(0);
        expect(gap).toBeLessThanOrEqual(6);
      }),
      { numRuns: 2000 },
    );
  });

  it('never goes backwards as time goes forwards (daylight saving included)', () => {
    fc.assert(
      fc.property(instant, fc.integer({ min: 0, max: 30 * DAY }), zone, (t, step, tz) => {
        expect(weekStartOf(t + step, tz) >= weekStartOf(t, tz)).toBe(true);
      }),
      { numRuns: 2000 },
    );
  });

  it('turns over at local midnight between Sunday and Monday', () => {
    // Monday 2026-11-30 00:00 in Chicago is 06:00 UTC; Sunday's last minute is in the week before.
    const monday = Date.UTC(2026, 10, 30, 6);
    expect(weekStartOf(monday, 'America/Chicago')).toBe('2026-11-30');
    expect(weekStartOf(monday - 60_000, 'America/Chicago')).toBe('2026-11-23');
    // The same instant is already Monday afternoon in Tokyo, and still Sunday in Pago Pago.
    expect(weekStartOf(monday, 'Asia/Tokyo')).toBe('2026-11-30');
    expect(weekStartOf(monday, 'Pacific/Pago_Pago')).toBe('2026-11-23');
  });

  it('keeps the week across a daylight-saving change (Warsaw, last Sunday of March)', () => {
    // 2026-03-29 is a Sunday: clocks go 02:00 → 03:00, so its 23 hours are all in the week of the 23rd.
    for (let h = 0; h < 23; h++)
      expect(weekStartOf(Date.UTC(2026, 2, 28, 23) + h * 3_600_000, 'Europe/Warsaw')).toBe(
        '2026-03-23',
      );
    expect(weekStartOf(Date.UTC(2026, 2, 29, 22), 'Europe/Warsaw')).toBe('2026-03-30');
  });
});
