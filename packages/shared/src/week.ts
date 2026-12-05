// The weekly goal's week (05 §7, 02 §4.3 `goal.progress.weekStart`): it starts on Monday in the
// family's time zone (`FamilySettings.timezone`). Pure: an instant and a zone give a date.

const formatters = new Map<string, Intl.DateTimeFormat>();

function formatter(timeZone: string): Intl.DateTimeFormat {
  let f = formatters.get(timeZone);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone,
      year: 'numeric',
      month: 'numeric',
      day: 'numeric',
      hourCycle: 'h23',
    });
    formatters.set(timeZone, f);
  }
  return f;
}

/** The calendar date at `instantMs` in `timeZone`, as `YYYY-MM-DD`. */
export function localDateOf(instantMs: number, timeZone: string): string {
  const parts = formatter(timeZone).formatToParts(new Date(instantMs));
  const get = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((p) => p.type === type)?.value);
  return isoDate(Date.UTC(get('year'), get('month') - 1, get('day')));
}

function isoDate(utcMidnightMs: number): string {
  return new Date(utcMidnightMs).toISOString().slice(0, 10);
}

/**
 * The Monday that starts the week holding `instantMs` in `timeZone`, as `YYYY-MM-DD`: the local
 * date, moved back to its Monday (a calendar date, so daylight-saving changes cannot shift it).
 */
export function weekStartOf(instantMs: number, timeZone: string): string {
  const date = localDateOf(instantMs, timeZone);
  const utc = Date.parse(`${date}T00:00:00Z`);
  const fromMonday = (new Date(utc).getUTCDay() + 6) % 7;
  return isoDate(utc - fromMonday * 86_400_000);
}
