import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of, throwError } from 'rxjs';
import { ApiError } from '@core/api/jolpica/api-error';
import { JolpicaApi } from '@core/api/jolpica/jolpica-api';
import { DriverProfileRepository } from '../domain/driver-profile.repository';
import { CareerRaceDto } from './driver-profile.dto';
import { JolpicaDriverProfileRepository } from './jolpica-driver-profile.repository';
import {
  HAMILTON,
  RACE_RETIREMENT,
  RACE_SHARED_CAR,
  RACE_WIN,
  SEASON_2007,
  SEASON_2020,
} from './testing/driver-profile.fixtures';

const META = { series: 'f1', url: 'u', limit: '100', offset: '0' };
const page = <T extends object>(table: T, total = 1) => ({
  ...META,
  total: String(total),
  ...table,
});

describe('JolpicaDriverProfileRepository', () => {
  const get = vi.fn();

  function repository(): DriverProfileRepository {
    return TestBed.inject(JolpicaDriverProfileRepository);
  }

  beforeEach(() => {
    get.mockReset();
    TestBed.configureTestingModule({
      providers: [JolpicaDriverProfileRepository, { provide: JolpicaApi, useValue: { get } }],
    });
  });

  describe('info', () => {
    it('asks for the driver by identifier, written safely', async () => {
      get.mockReturnValue(of(page({ DriverTable: { Drivers: [HAMILTON] } })));

      await firstValueFrom(repository().getInfo('a/b c'));

      expect(get.mock.calls[0][0]).toBe('drivers/a%2Fb%20c');
    });

    it('returns the driver', async () => {
      get.mockReturnValue(of(page({ DriverTable: { Drivers: [HAMILTON] } })));

      const info = await firstValueFrom(repository().getInfo('hamilton'));

      expect(info?.name).toBe('Lewis Hamilton');
    });

    it('returns null when the data service does not know the driver', async () => {
      get.mockReturnValue(of(page({ DriverTable: { Drivers: [] } }, 0)));

      expect(await firstValueFrom(repository().getInfo('nobody'))).toBeNull();
    });

    it('fails with an invalid-response error when the driver table is missing', async () => {
      get.mockReturnValue(of(page({})));

      await expect(firstValueFrom(repository().getInfo('hamilton'))).rejects.toMatchObject({
        kind: 'invalid-response',
      });
    });
  });

  describe('seasons', () => {
    it('asks for the standings of the driver in every season', async () => {
      get.mockReturnValue(of(page({ StandingsTable: { StandingsLists: [] } }, 0)));

      await firstValueFrom(repository().getSeasons('hamilton'));

      expect(get).toHaveBeenCalledExactlyOnceWith('drivers/hamilton/driverstandings', {
        limit: 100,
        offset: 0,
      });
    });

    it('returns the seasons oldest first', async () => {
      get.mockReturnValue(
        of(page({ StandingsTable: { StandingsLists: [SEASON_2020, SEASON_2007] } }, 2)),
      );

      const seasons = await firstValueFrom(repository().getSeasons('hamilton'));

      expect(seasons.map((s) => s.season)).toEqual([2007, 2020]);
    });

    it('names the malformed season in the error', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      get.mockReturnValue(
        of(page({ StandingsTable: { StandingsLists: [SEASON_2020, { season: '2007' }] } }, 2)),
      );

      const failure = await firstValueFrom(repository().getSeasons('hamilton')).catch((e) => e);

      expect(failure).toMatchObject({ kind: 'invalid-response' });
      expect(failure.message).toContain('season standing #2');
    });
  });

  describe('career', () => {
    const racesPage = (races: readonly CareerRaceDto[], total = races.length) =>
      page({ RaceTable: { Races: races } }, total);

    it('asks for every result of the driver', async () => {
      get.mockReturnValue(of(racesPage([])));

      await firstValueFrom(repository().getCareer('hamilton'));

      expect(get).toHaveBeenCalledExactlyOnceWith('drivers/hamilton/results', {
        limit: 100,
        offset: 0,
      });
    });

    it('returns the results oldest first', async () => {
      get.mockReturnValue(of(racesPage([RACE_WIN, RACE_RETIREMENT, RACE_SHARED_CAR])));

      const career = await firstValueFrom(repository().getCareer('hamilton'));

      expect(career.map((r) => `${r.season}/${r.round}`)).toEqual([
        '1950/4',
        '1950/4',
        '2007/9',
        '2020/3',
      ]);
    });

    it('orders the races of the same season by round', async () => {
      const round = (n: string): CareerRaceDto => ({ ...RACE_WIN, season: '2020', round: n });
      get.mockReturnValue(of(racesPage([round('10'), round('2'), round('7')])));

      const career = await firstValueFrom(repository().getCareer('hamilton'));

      expect(career.map((r) => r.round)).toEqual([2, 7, 10]);
    });

    it('joins every page when the career has more races than fit in one', async () => {
      const race = (season: number): CareerRaceDto => ({
        ...RACE_WIN,
        season: String(season),
        round: '1',
      });
      get.mockImplementation((_path: string, query: { offset: number }) =>
        of(racesPage(query.offset === 0 ? [race(2010), race(2011)] : [race(2009)], 101)),
      );

      const career = await firstValueFrom(repository().getCareer('hamilton'));

      expect(career.map((r) => r.season)).toEqual([2009, 2010, 2011]);
      expect(get).toHaveBeenCalledTimes(2);
    });

    it('is empty for a driver without races', async () => {
      get.mockReturnValue(of(racesPage([], 0)));

      expect(await firstValueFrom(repository().getCareer('nobody'))).toEqual([]);
    });

    it('names the malformed race in the error', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      get.mockReturnValue(of(racesPage([RACE_WIN, { ...RACE_RETIREMENT, raceName: '' }])));

      const failure = await firstValueFrom(repository().getCareer('hamilton')).catch((e) => e);

      expect(failure).toMatchObject({ kind: 'invalid-response' });
      expect(failure.message).toContain('career race #2');
    });
  });

  it('passes gateway errors through unchanged', async () => {
    get.mockReturnValue(throwError(() => new ApiError('rate-limited', 429)));

    await expect(firstValueFrom(repository().getInfo('hamilton'))).rejects.toMatchObject({
      kind: 'rate-limited',
    });
    await expect(firstValueFrom(repository().getSeasons('hamilton'))).rejects.toMatchObject({
      kind: 'rate-limited',
    });
    await expect(firstValueFrom(repository().getCareer('hamilton'))).rejects.toMatchObject({
      kind: 'rate-limited',
    });
  });
});
