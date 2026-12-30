import { ApiError } from '@core/api/jolpica/api-error';
import {
  CareerRaceDto,
  DriverInfoDto,
  SeasonStandingListDto,
  SprintRaceDto,
} from './driver-profile.dto';
import {
  toCareerResults,
  toDriverInfo,
  toSeasonStanding,
  toSeasonYear,
  toSprintPoints,
} from './driver-profile.mapper';
import {
  EARLY_DRIVER,
  HAMILTON,
  RACE_RETIREMENT,
  RACE_SHARED_CAR,
  RACE_WIN,
  SEASON_2007,
  SEASON_2020,
  SPRINT_2021,
  SPRINT_2023,
} from './testing/driver-profile.fixtures';

describe('toDriverInfo', () => {
  it('maps the driver, with a full name', () => {
    expect(toDriverInfo(HAMILTON)).toEqual({
      id: 'hamilton',
      givenName: 'Lewis',
      familyName: 'Hamilton',
      name: 'Lewis Hamilton',
      number: 44,
      code: 'HAM',
      nationality: 'British',
      dateOfBirth: '1985-01-07',
    });
  });

  it('accepts what early drivers do not have', () => {
    expect(toDriverInfo(EARLY_DRIVER)).toMatchObject({
      number: null,
      code: null,
      nationality: '',
      dateOfBirth: null,
    });
  });

  it('reads a number or a code that is empty as missing', () => {
    expect(toDriverInfo({ ...HAMILTON, permanentNumber: '', code: '' })).toMatchObject({
      number: null,
      code: null,
    });
  });

  it('reads a date of birth that is not a calendar date as unknown', () => {
    for (const dateOfBirth of ['soon', '1985-1-7', '']) {
      expect(toDriverInfo({ ...HAMILTON, dateOfBirth }).dateOfBirth, dateOfBirth).toBeNull();
    }
  });

  it('rejects a driver without an identifier or a name', () => {
    const invalid = (changes: Partial<Record<keyof DriverInfoDto, unknown>>) => () =>
      toDriverInfo({ ...HAMILTON, ...changes } as DriverInfoDto);

    expect(invalid({ driverId: '' })).toThrow(ApiError);
    expect(invalid({ givenName: '' })).toThrow(ApiError);
    expect(invalid({ familyName: '' })).toThrow(ApiError);
  });
});

describe('toSeasonStanding', () => {
  it('maps the season, the place, the points, the wins and the team', () => {
    expect(toSeasonStanding(SEASON_2020)).toEqual({
      season: 2020,
      position: 1,
      points: 347,
      wins: 11,
      teams: [{ id: 'mercedes', name: 'Mercedes' }],
    });
  });

  it('keeps every team of a season in which the driver changed teams, in order', () => {
    const moved: SeasonStandingListDto = {
      season: '2024',
      DriverStandings: [
        {
          ...SEASON_2020.DriverStandings![0],
          Constructors: [
            { constructorId: 'rb', name: 'RB' },
            { constructorId: 'red_bull', name: 'Red Bull' },
          ],
        },
      ],
    };

    expect(toSeasonStanding(moved).teams.map((t) => t.id)).toEqual(['rb', 'red_bull']);
  });

  it('has no position when the entry does not have one', () => {
    const unranked: SeasonStandingListDto = {
      season: '2007',
      DriverStandings: [{ ...SEASON_2007.DriverStandings![0], position: undefined }],
    };

    expect(toSeasonStanding(unranked).position).toBeNull();
  });

  it('rejects a season that is not a year', () => {
    expect(() => toSeasonStanding({ ...SEASON_2020, season: 'last' })).toThrow(ApiError);
  });

  it('rejects a season without a standing', () => {
    expect(() => toSeasonStanding({ season: '2020' })).toThrow(ApiError);
    expect(() => toSeasonStanding({ season: '2020', DriverStandings: [] })).toThrow(ApiError);
  });

  it('rejects points that are not a number', () => {
    const broken: SeasonStandingListDto = {
      season: '2020',
      DriverStandings: [{ ...SEASON_2020.DriverStandings![0], points: 'many' }],
    };

    expect(() => toSeasonStanding(broken)).toThrow(ApiError);
  });
});

describe('toCareerResults', () => {
  it('maps the race and the result', () => {
    expect(toCareerResults(RACE_WIN)).toEqual([
      {
        season: 2020,
        round: 3,
        raceName: 'Hungarian Grand Prix',
        date: '2020-07-19',
        grid: 1,
        position: 1,
        positionText: '1',
        points: 25,
        status: 'Finished',
        team: { id: 'mercedes', name: 'Mercedes' },
      },
    ]);
  });

  it('keeps the letter of a retirement and the start from the pit lane', () => {
    expect(toCareerResults(RACE_RETIREMENT)[0]).toMatchObject({
      positionText: 'R',
      grid: 0,
      status: 'Engine',
    });
  });

  it('gives one entry for each driver that shared the car', () => {
    expect(toCareerResults(RACE_SHARED_CAR)).toHaveLength(2);
  });

  it('gives nothing for a race without results', () => {
    expect(toCareerResults({ ...RACE_WIN, Results: undefined })).toEqual([]);
    expect(toCareerResults({ ...RACE_WIN, Results: [] })).toEqual([]);
  });

  it('accepts what the service leaves out', () => {
    const [result] = toCareerResults({ ...RACE_WIN, Results: [{ points: '0' }] });

    expect(result).toMatchObject({
      position: null,
      positionText: '',
      grid: null,
      status: '',
      team: null,
    });
  });

  it('reads a position that is not a whole number as none', () => {
    const [result] = toCareerResults({
      ...RACE_WIN,
      Results: [{ ...RACE_WIN.Results![0], position: '-' }],
    });

    expect(result.position).toBeNull();
  });

  describe('invalid data', () => {
    const invalid = (changes: Partial<Record<keyof CareerRaceDto, unknown>>) => () =>
      toCareerResults({ ...RACE_WIN, ...changes } as CareerRaceDto);

    it('rejects a race without a valid season, round, name or date', () => {
      expect(invalid({ season: 'x' })).toThrow(ApiError);
      expect(invalid({ round: '0' })).toThrow(ApiError);
      expect(invalid({ raceName: '' })).toThrow(ApiError);
      expect(invalid({ date: 'soon' })).toThrow(ApiError);
    });

    it('rejects points that are not a number', () => {
      expect(invalid({ Results: [{ ...RACE_WIN.Results![0], points: 'many' }] })).toThrow(ApiError);
    });
  });
});

describe('toSprintPoints', () => {
  it('maps the season, the round and the points of the sprint', () => {
    expect(toSprintPoints(SPRINT_2023)).toEqual([{ season: 2023, round: 4, points: 8 }]);
    expect(toSprintPoints(SPRINT_2021)).toEqual([{ season: 2021, round: 10, points: 2 }]);
  });

  it('keeps a sprint in which the driver did not score', () => {
    expect(toSprintPoints({ ...SPRINT_2023, SprintResults: [{ points: '0' }] })[0].points).toBe(0);
  });

  it('gives nothing for a weekend without sprint results', () => {
    expect(toSprintPoints({ ...SPRINT_2023, SprintResults: undefined })).toEqual([]);
    expect(toSprintPoints({ ...SPRINT_2023, SprintResults: [] })).toEqual([]);
  });

  describe('invalid data', () => {
    const invalid = (changes: Partial<Record<keyof SprintRaceDto, unknown>>) => () =>
      toSprintPoints({ ...SPRINT_2023, ...changes } as SprintRaceDto);

    it('rejects a season that is not a year', () => {
      expect(invalid({ season: 'x' })).toThrow(ApiError);
      expect(invalid({ season: '23' })).toThrow(ApiError);
    });

    it('rejects a round that is not a positive whole number', () => {
      for (const round of ['x', '0', '1.5', '']) {
        expect(invalid({ round }), round).toThrow(ApiError);
      }
    });

    it('rejects points that are not a number', () => {
      expect(invalid({ SprintResults: [{ points: 'many' }] })).toThrow(ApiError);
    });
  });
});

describe('toSeasonYear', () => {
  it('reads the year of a season', () => {
    expect(toSeasonYear({ season: '2020' })).toBe(2020);
    expect(toSeasonYear({ season: '1950' })).toBe(1950);
  });

  it('rejects what is not a year', () => {
    for (const season of ['', 'last', '20', '20201', '2020 ', '20.2']) {
      expect(() => toSeasonYear({ season }), season).toThrow(ApiError);
    }
  });
});
