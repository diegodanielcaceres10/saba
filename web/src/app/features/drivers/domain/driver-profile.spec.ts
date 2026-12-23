import {
  ageOf,
  careerStatsOf,
  latestTeamOf,
  racesOfSeason,
  seasonsRaced,
  titlesOf,
  totalPointsOf,
} from './driver-profile';
import { careerResult, seasonStanding, team } from './testing/profile-builders';

const finish = (positionText: string, overrides = {}) =>
  careerResult({ positionText, position: Number(positionText) || null, ...overrides });

describe('careerStatsOf', () => {
  it('is all zeros for a driver with no results', () => {
    expect(careerStatsOf([])).toEqual({ starts: 0, wins: 0, podiums: 0, poles: 0, retirements: 0 });
  });

  it('counts every result as a start', () => {
    expect(careerStatsOf([finish('8'), finish('12'), finish('R')]).starts).toBe(3);
  });

  it('counts the wins as the first places', () => {
    expect(careerStatsOf([finish('1'), finish('2'), finish('1'), finish('8')]).wins).toBe(2);
  });

  it('counts the podiums as the first three places, wins included', () => {
    expect(careerStatsOf([finish('1'), finish('2'), finish('3'), finish('4')]).podiums).toBe(3);
  });

  it('does not count a podium that was taken away by a disqualification', () => {
    const disqualified = careerResult({ positionText: 'D', position: 2 });

    expect(careerStatsOf([disqualified]).podiums).toBe(0);
    expect(careerStatsOf([disqualified]).wins).toBe(0);
  });

  it('does not count a win that was taken away by a disqualification', () => {
    const disqualified = careerResult({ positionText: 'D', position: 1 });

    expect(careerStatsOf([disqualified]).wins).toBe(0);
    expect(careerStatsOf([disqualified]).podiums).toBe(0);
  });

  describe('poles', () => {
    it('are the races that started from the first place of the grid', () => {
      const stats = careerStatsOf([
        finish('5', { grid: 1 }),
        finish('5', { grid: 2 }),
        finish('R', { grid: 1 }),
      ]);

      expect(stats.poles).toBe(2);
    });

    it('are not a start from the pit lane or from an unknown place', () => {
      const stats = careerStatsOf([finish('5', { grid: 0 }), finish('5', { grid: null })]);

      expect(stats.poles).toBe(0);
    });
  });

  describe('retirements', () => {
    it('are the races that ended with a retirement', () => {
      expect(careerStatsOf([finish('R'), finish('R'), finish('1')]).retirements).toBe(2);
    });

    it('are not disqualifications, withdrawals or other letters', () => {
      const others = ['D', 'W', 'N', 'F', 'E', '-'].map((letter) =>
        careerResult({ positionText: letter }),
      );

      expect(careerStatsOf(others).retirements).toBe(0);
    });
  });

  it('counts each indicator on its own', () => {
    const stats = careerStatsOf([
      finish('1', { grid: 1 }),
      finish('2', { grid: 3 }),
      finish('R', { grid: 1 }),
      finish('9', { grid: 12 }),
    ]);

    expect(stats).toEqual({ starts: 4, wins: 1, podiums: 2, poles: 2, retirements: 1 });
  });
});

describe('titlesOf', () => {
  it('counts the seasons that ended in first place', () => {
    const seasons = [
      seasonStanding({ season: 2019, position: 1 }),
      seasonStanding({ season: 2020, position: 2 }),
      seasonStanding({ season: 2021, position: 1 }),
    ];

    expect(titlesOf(seasons)).toBe(2);
  });

  it('does not count a season without a position', () => {
    expect(titlesOf([seasonStanding({ position: null })])).toBe(0);
  });

  it('is zero without seasons', () => {
    expect(titlesOf([])).toBe(0);
  });
});

describe('totalPointsOf', () => {
  it('adds the points of every season, fractions included', () => {
    const seasons = [
      seasonStanding({ points: 100 }),
      seasonStanding({ points: 4.5 }),
      seasonStanding({ points: 0 }),
    ];

    expect(totalPointsOf(seasons)).toBe(104.5);
  });

  it('is zero without seasons', () => {
    expect(totalPointsOf([])).toBe(0);
  });
});

describe('latestTeamOf', () => {
  it('is the team of the most recent season, whatever the order of the list', () => {
    const seasons = [
      seasonStanding({ season: 2023, teams: [team('mercedes', 'Mercedes')] }),
      seasonStanding({ season: 2025, teams: [team('ferrari', 'Ferrari')] }),
      seasonStanding({ season: 2024, teams: [team('mercedes', 'Mercedes')] }),
    ];

    expect(latestTeamOf(seasons)).toEqual(team('ferrari', 'Ferrari'));
  });

  it('is the team the driver raced for last in a season in which he changed teams', () => {
    const moved = seasonStanding({ teams: [team('rb', 'RB'), team('red_bull', 'Red Bull')] });

    expect(latestTeamOf([moved])).toEqual(team('red_bull', 'Red Bull'));
  });

  it('is null without seasons or without teams', () => {
    expect(latestTeamOf([])).toBeNull();
    expect(latestTeamOf([seasonStanding({ teams: [] })])).toBeNull();
  });
});

describe('ageOf', () => {
  const on = (day: string) => new Date(`${day}T12:00:00Z`);

  it('is the number of full years since the birth', () => {
    expect(ageOf('1985-01-07', on('2025-06-01'))).toBe(40);
  });

  it('counts the birthday on the day itself', () => {
    expect(ageOf('1985-01-07', on('2025-01-07'))).toBe(40);
  });

  it('does not count it the day before', () => {
    expect(ageOf('1985-01-07', on('2025-01-06'))).toBe(39);
  });

  it('turns the year on 1 March for those born on 29 February in a year that is not leap', () => {
    expect(ageOf('2000-02-29', on('2025-02-28'))).toBe(24);
    expect(ageOf('2000-02-29', on('2025-03-01'))).toBe(25);
  });

  it('uses the date in UTC, whatever the hour', () => {
    expect(ageOf('1985-01-07', new Date('2025-01-07T00:30:00Z'))).toBe(40);
    expect(ageOf('1985-01-07', new Date('2025-01-06T23:30:00Z'))).toBe(39);
  });

  it('is unknown when the date of birth is missing or is not a calendar date', () => {
    expect(ageOf(null, on('2025-06-01'))).toBeNull();
    expect(ageOf('soon', on('2025-06-01'))).toBeNull();
    expect(ageOf('1985-1-7', on('2025-06-01'))).toBeNull();
  });

  it('is unknown for a birth that is still to come', () => {
    expect(ageOf('2030-01-01', on('2025-06-01'))).toBeNull();
  });
});

describe('seasonsRaced', () => {
  it('lists each season once, the most recent first', () => {
    const results = [
      careerResult({ season: 2007, round: 1 }),
      careerResult({ season: 2020, round: 1 }),
      careerResult({ season: 2007, round: 2 }),
      careerResult({ season: 2008, round: 1 }),
    ];

    expect(seasonsRaced(results)).toEqual([2020, 2008, 2007]);
  });

  it('is empty for a driver without races', () => {
    expect(seasonsRaced([])).toEqual([]);
  });
});

describe('racesOfSeason', () => {
  const results = [
    careerResult({ season: 2020, round: 3, raceName: 'Third' }),
    careerResult({ season: 2007, round: 1, raceName: 'Other season' }),
    careerResult({ season: 2020, round: 1, raceName: 'First' }),
    careerResult({ season: 2020, round: 2, raceName: 'Second' }),
  ];

  it('are the races of that season only, in round order', () => {
    expect(racesOfSeason(results, 2020).map((r) => r.raceName)).toEqual([
      'First',
      'Second',
      'Third',
    ]);
  });

  it('keeps both entries of a race in which a car was shared, in the order given', () => {
    const shared = [
      careerResult({ season: 1950, round: 4, position: 3, positionText: '3', points: 2 }),
      careerResult({ season: 1950, round: 4, position: 3, positionText: '3', points: 1 }),
    ];

    expect(racesOfSeason(shared, 1950).map((r) => r.points)).toEqual([2, 1]);
  });

  it('is empty for a season in which the driver did not race', () => {
    expect(racesOfSeason(results, 2015)).toEqual([]);
  });

  it('does not change the list it is given', () => {
    const original = [...results];

    racesOfSeason(results, 2020);

    expect(results).toEqual(original);
  });
});
