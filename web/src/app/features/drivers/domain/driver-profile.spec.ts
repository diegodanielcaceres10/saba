import { careerStatsOf, latestTeamOf, titlesOf, totalPointsOf } from './driver-profile';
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
