/** Weekday, day and month of an instant, in the given language and time zone. */
export function formatDay(instant: Date, locale: string, timeZone: string): string {
  return new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone,
  }).format(instant);
}

/** Time of day of an instant with the name of the time zone, e.g. `1:00 AM GMT-3`. */
export function formatTime(instant: Date, locale: string, timeZone: string): string {
  return new Intl.DateTimeFormat(locale, {
    hour: '2-digit',
    minute: '2-digit',
    timeZoneName: 'short',
    timeZone,
  }).format(instant);
}

/**
 * A calendar date such as a birthday, as `YYYY-MM-DD`, written in full in the requested language.
 * It has no time, so it is read and written in UTC and never moves to another day.
 */
export function formatFullDate(date: string, locale: string): string {
  return new Intl.DateTimeFormat(locale, { dateStyle: 'long', timeZone: 'UTC' }).format(
    new Date(`${date}T00:00:00Z`),
  );
}
