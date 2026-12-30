import { TestBed } from '@angular/core/testing';
import { firstValueFrom, of, throwError } from 'rxjs';
import { ApiError } from '@core/api/jolpica/api-error';
import { JolpicaApi } from '@core/api/jolpica/jolpica-api';
import { DriverProfileRepository } from '../domain/driver-profile.repository';
import { CareerRaceDto, SeasonStandingListDto, SprintRaceDto } from './driver-profile.dto';
import { JolpicaDriverProfileRepository } from './jolpica-driver-profile.repository';
import {
  HAMILTON,
  RACE_RETIREMENT,
  RACE_SHARED_CAR,
  RACE_WIN,
  SEASON_2007,
  SEASON_2020,
  SEASON_ENTRIES,
  SPRINT_2021,
  SPRINT_2023,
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
    // Jolpica does not answer a driver's standings without a year, so each season is asked for
    // on its own, and the requests are spaced out to stay within the limit of the service.
    const SPACING_MS = 300;
    const seasonsPage = (seasons: readonly { season: string }[]) =>
      page({ SeasonTable: { Seasons: seasons } }, seasons.length);
    const standingsPage = (lists: readonly SeasonStandingListDto[]) =>
      page({ StandingsTable: { StandingsLists: lists } }, lists.length);

    beforeEach(() => {
      vi.useFakeTimers();
      get.mockImplementation((path: string) => {
        if (path.endsWith('/seasons')) {
          return of(seasonsPage(SEASON_ENTRIES));
        }
        return of(standingsPage(path.startsWith('2020/') ? [SEASON_2020] : [SEASON_2007]));
      });
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    /** Runs the request to the end, letting the timers that space the requests go by. */
    async function load(driverId = 'hamilton') {
      const result = firstValueFrom(repository().getSeasons(driverId)).catch((error) => error);
      await vi.runAllTimersAsync();
      return result;
    }

    it('asks first for the seasons in which the driver raced, written safely', async () => {
      get.mockReturnValue(of(seasonsPage([])));

      await load('a/b c');

      expect(get).toHaveBeenCalledExactlyOnceWith('drivers/a%2Fb%20c/seasons', {
        limit: 100,
        offset: 0,
      });
    });

    it('asks then for the standings of the driver in each of them, with the year in the path', async () => {
      await load();

      expect(get.mock.calls.map(([path]) => path)).toEqual([
        'drivers/hamilton/seasons',
        '2007/drivers/hamilton/driverstandings',
        '2020/drivers/hamilton/driverstandings',
      ]);
    });

    it('writes the driver safely in each request', async () => {
      await load('a/b c');

      expect(get.mock.calls[1][0]).toBe('2007/drivers/a%2Fb%20c/driverstandings');
    });

    it('returns the seasons oldest first, whatever the order they were listed in', async () => {
      get.mockImplementation((path: string) =>
        path.endsWith('/seasons')
          ? of(seasonsPage([{ season: '2020' }, { season: '2007' }]))
          : of(standingsPage(path.startsWith('2020/') ? [SEASON_2020] : [SEASON_2007])),
      );

      const seasons = await load();

      expect(seasons.map((s: { season: number }) => s.season)).toEqual([2007, 2020]);
    });

    it('leaves out a season in which the driver has no standing', async () => {
      get.mockImplementation((path: string) =>
        path.endsWith('/seasons')
          ? of(seasonsPage(SEASON_ENTRIES))
          : of(standingsPage(path.startsWith('2020/') ? [SEASON_2020] : [])),
      );

      const seasons = await load();

      expect(seasons.map((s: { season: number }) => s.season)).toEqual([2020]);
    });

    it('is empty, without asking for any standing, for a driver without seasons', async () => {
      get.mockReturnValue(of(seasonsPage([])));

      expect(await load()).toEqual([]);
      expect(get).toHaveBeenCalledTimes(1);
    });

    it('spaces the requests of the seasons so as not to pass the limit of the service', async () => {
      const result = firstValueFrom(repository().getSeasons('hamilton'));
      const calls = () => get.mock.calls.length;

      await vi.advanceTimersByTimeAsync(0);
      expect(calls()).toBe(2); // the seasons, and the first standing
      await vi.advanceTimersByTimeAsync(SPACING_MS - 1);
      expect(calls()).toBe(2);
      await vi.advanceTimersByTimeAsync(1);
      expect(calls()).toBe(3);
      await result;
    });

    describe('failures', () => {
      it('fails with an invalid-response error when the list of seasons is missing', async () => {
        get.mockReturnValue(of(page({})));

        expect(await load()).toMatchObject({ kind: 'invalid-response' });
      });

      it('fails with an invalid-response error that names the malformed season', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        get.mockReturnValue(of(seasonsPage([{ season: '2007' }, { season: 'last' }])));

        const failure = await load();

        expect(failure).toMatchObject({ kind: 'invalid-response' });
        expect(failure.message).toContain('season #2');
      });

      it('fails with an invalid-response error that names a malformed standing', async () => {
        vi.spyOn(console, 'error').mockImplementation(() => undefined);
        get.mockImplementation((path: string) =>
          path.endsWith('/seasons')
            ? of(seasonsPage(SEASON_ENTRIES))
            : of(standingsPage([{ season: '2007' }])),
        );

        const failure = await load();

        expect(failure).toMatchObject({ kind: 'invalid-response' });
        expect(failure.message).toContain('season standing #1');
      });

      it('fails with an invalid-response error when the standings table is missing', async () => {
        get.mockImplementation((path: string) =>
          path.endsWith('/seasons') ? of(seasonsPage(SEASON_ENTRIES)) : of(page({})),
        );

        expect(await load()).toMatchObject({ kind: 'invalid-response' });
      });

      it('fails when the request of a season fails, whichever it is', async () => {
        get.mockImplementation((path: string) =>
          path.endsWith('/seasons')
            ? of(seasonsPage(SEASON_ENTRIES))
            : path.startsWith('2020/')
              ? throwError(() => new ApiError('rate-limited', 429))
              : of(standingsPage([SEASON_2007])),
        );

        expect(await load()).toMatchObject({ kind: 'rate-limited' });
      });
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

  describe('sprints', () => {
    const sprintsPage = (races: readonly SprintRaceDto[], total = races.length) =>
      page({ RaceTable: { Races: races } }, total);

    it('asks for every sprint of the driver, written safely', async () => {
      get.mockReturnValue(of(sprintsPage([], 0)));

      await firstValueFrom(repository().getSprints('a/b c'));

      expect(get).toHaveBeenCalledExactlyOnceWith('drivers/a%2Fb%20c/sprint', {
        limit: 100,
        offset: 0,
      });
    });

    it('returns the points of each sprint, oldest first', async () => {
      get.mockReturnValue(of(sprintsPage([SPRINT_2023, SPRINT_2021])));

      const sprints = await firstValueFrom(repository().getSprints('hamilton'));

      expect(sprints).toEqual([
        { season: 2021, round: 10, points: 2 },
        { season: 2023, round: 4, points: 8 },
      ]);
    });

    it('orders the sprints of the same season by round', async () => {
      const round = (n: string): SprintRaceDto => ({ ...SPRINT_2023, round: n });
      get.mockReturnValue(of(sprintsPage([round('10'), round('2'), round('7')])));

      const sprints = await firstValueFrom(repository().getSprints('hamilton'));

      expect(sprints.map((s) => s.round)).toEqual([2, 7, 10]);
    });

    it('is empty for a driver who never took part in a sprint', async () => {
      get.mockReturnValue(of(sprintsPage([], 0)));

      expect(await firstValueFrom(repository().getSprints('farina'))).toEqual([]);
    });

    it('joins every page when there are more sprints than fit in one', async () => {
      const sprint = (season: number): SprintRaceDto => ({
        ...SPRINT_2023,
        season: String(season),
      });
      get.mockImplementation((_path: string, query: { offset: number }) =>
        of(sprintsPage(query.offset === 0 ? [sprint(2024), sprint(2025)] : [sprint(2023)], 101)),
      );

      const sprints = await firstValueFrom(repository().getSprints('hamilton'));

      expect(sprints.map((s) => s.season)).toEqual([2023, 2024, 2025]);
      expect(get).toHaveBeenCalledTimes(2);
    });

    it('fails with an invalid-response error when the race table is missing', async () => {
      get.mockReturnValue(of(page({})));

      await expect(firstValueFrom(repository().getSprints('hamilton'))).rejects.toMatchObject({
        kind: 'invalid-response',
      });
    });

    it('names the malformed sprint in the error', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => undefined);
      get.mockReturnValue(of(sprintsPage([SPRINT_2021, { ...SPRINT_2023, round: '0' }])));

      const failure = await firstValueFrom(repository().getSprints('hamilton')).catch((e) => e);

      expect(failure).toMatchObject({ kind: 'invalid-response' });
      expect(failure.message).toContain('sprint #2');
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
    await expect(firstValueFrom(repository().getSprints('hamilton'))).rejects.toMatchObject({
      kind: 'rate-limited',
    });
  });
});
