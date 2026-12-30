import {
  CareerRaceDto,
  DriverInfoDto,
  SeasonStandingListDto,
  SprintRaceDto,
} from '../driver-profile.dto';

/*
 * Sample entries that follow the documented structure of the Jolpica data of one driver.
 * The values are representative; the tests do not depend on them being historically exact.
 */

export const HAMILTON: DriverInfoDto = {
  driverId: 'hamilton',
  permanentNumber: '44',
  code: 'HAM',
  givenName: 'Lewis',
  familyName: 'Hamilton',
  dateOfBirth: '1985-01-07',
  nationality: 'British',
};

/** Early drivers have no number, no code and often no date of birth. */
export const EARLY_DRIVER: DriverInfoDto = {
  driverId: 'farina',
  givenName: 'Nino',
  familyName: 'Farina',
};

const HAMILTON_DRIVER = {
  driverId: 'hamilton',
  givenName: 'Lewis',
  familyName: 'Hamilton',
  nationality: 'British',
};

export const SEASON_2020: SeasonStandingListDto = {
  season: '2020',
  DriverStandings: [
    {
      position: '1',
      points: '347',
      wins: '11',
      Driver: HAMILTON_DRIVER,
      Constructors: [{ constructorId: 'mercedes', name: 'Mercedes' }],
    },
  ],
};

export const SEASON_2007: SeasonStandingListDto = {
  season: '2007',
  DriverStandings: [
    {
      position: '2',
      points: '109',
      wins: '4',
      Driver: HAMILTON_DRIVER,
      Constructors: [{ constructorId: 'mclaren', name: 'McLaren' }],
    },
  ],
};

export const RACE_WIN: CareerRaceDto = {
  season: '2020',
  round: '3',
  raceName: 'Hungarian Grand Prix',
  date: '2020-07-19',
  Results: [
    {
      position: '1',
      positionText: '1',
      points: '25',
      grid: '1',
      status: 'Finished',
      Constructor: { constructorId: 'mercedes', name: 'Mercedes' },
    },
  ],
};

export const RACE_RETIREMENT: CareerRaceDto = {
  season: '2007',
  round: '9',
  raceName: 'European Grand Prix',
  date: '2007-07-22',
  Results: [
    {
      position: '15',
      positionText: 'R',
      points: '0',
      grid: '0',
      status: 'Engine',
      Constructor: { constructorId: 'mclaren', name: 'McLaren' },
    },
  ],
};

/** A shared car gives two entries for the same race. */
export const RACE_SHARED_CAR: CareerRaceDto = {
  season: '1950',
  round: '4',
  raceName: 'Swiss Grand Prix',
  date: '1950-05-28',
  Results: [
    {
      position: '3',
      positionText: '3',
      points: '2',
      grid: '4',
      status: 'Finished',
      Constructor: { constructorId: 'alfa', name: 'Alfa Romeo' },
    },
    {
      position: '3',
      positionText: '3',
      points: '2',
      grid: '4',
      status: 'Finished',
      Constructor: { constructorId: 'alfa', name: 'Alfa Romeo' },
    },
  ],
};

/** A weekend with a sprint: the driver scored in it. */
export const SPRINT_2021: SprintRaceDto = {
  season: '2021',
  round: '10',
  SprintResults: [{ points: '2' }],
};

export const SPRINT_2023: SprintRaceDto = {
  season: '2023',
  round: '4',
  SprintResults: [{ points: '8' }],
};

/** What `drivers/{id}/seasons` returns: one entry per season in which the driver raced. */
export const SEASON_ENTRIES = [{ season: '2007' }, { season: '2020' }];
