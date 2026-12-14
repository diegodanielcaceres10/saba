import { formatDay, formatFullDate, formatTime } from './date-time';

const RACE_START = new Date('2024-03-24T04:00:00Z');
const BUENOS_AIRES = 'America/Argentina/Buenos_Aires';

describe('formatDay', () => {
  it('shows the weekday, day and month in the requested language', () => {
    const english = formatDay(RACE_START, 'en', 'UTC');
    const spanish = formatDay(RACE_START, 'es', 'UTC');

    expect(english).toContain('Sun');
    expect(english).toContain('Mar');
    expect(english).toContain('24');
    expect(spanish).toContain('dom');
    expect(spanish).toContain('24');
  });

  it('moves to the previous day when the time zone is behind UTC', () => {
    const day = formatDay(new Date('2024-03-24T01:30:00Z'), 'en', BUENOS_AIRES);

    expect(day).toContain('Sat');
    expect(day).toContain('23');
  });
});

describe('formatTime', () => {
  it('shows the time in the requested time zone with its name', () => {
    expect(formatTime(RACE_START, 'en', 'UTC')).toMatch(/4:00/);
    expect(formatTime(RACE_START, 'en', BUENOS_AIRES)).toMatch(/1:00/);
    expect(formatTime(RACE_START, 'en', BUENOS_AIRES)).toContain('GMT-3');
  });

  it('uses the 24-hour clock in Spanish', () => {
    expect(formatTime(new Date('2024-03-24T15:30:00Z'), 'es', 'UTC')).toMatch(/15:30/);
  });
});

describe('formatFullDate', () => {
  it('writes the day, the month and the year in the requested language', () => {
    const english = formatFullDate('1985-01-07', 'en');
    const spanish = formatFullDate('1985-01-07', 'es');

    expect(english).toContain('January');
    expect(english).toContain('7');
    expect(english).toContain('1985');
    expect(spanish).toContain('enero');
    expect(spanish).toContain('1985');
  });

  it('keeps the day it was given, as a calendar date has no time zone', () => {
    expect(formatFullDate('1985-01-07', 'en')).not.toContain('6,');
    expect(formatFullDate('1985-12-31', 'en')).toContain('December 31');
  });
});
