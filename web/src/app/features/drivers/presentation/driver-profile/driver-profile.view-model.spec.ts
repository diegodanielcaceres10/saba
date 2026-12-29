import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';
import { ApiError } from '@core/api/jolpica/api-error';
import {
  CareerResult,
  DriverInfo,
  SeasonStanding,
  SprintPoints,
} from '../../domain/driver-profile';
import { DriverProfileRepository } from '../../domain/driver-profile.repository';
import { careerResult, seasonStanding, team } from '../../domain/testing/profile-builders';
import { DriverProfileViewModel } from './driver-profile.view-model';

const info = (id: string, name = 'Lewis Hamilton'): DriverInfo => ({
  id,
  givenName: 'Lewis',
  familyName: 'Hamilton',
  name,
  number: 44,
  code: 'HAM',
  nationality: 'British',
  dateOfBirth: '1985-01-07',
});

/** Seasons as the data layer gives them: oldest first. */
const SEASONS: readonly SeasonStanding[] = [
  seasonStanding({
    season: 2007,
    position: 2,
    points: 109,
    wins: 4,
    teams: [team('mclaren', 'McLaren')],
  }),
  seasonStanding({
    season: 2008,
    position: 1,
    points: 98,
    wins: 5,
    teams: [team('mclaren', 'McLaren')],
  }),
  seasonStanding({
    season: 2020,
    position: 1,
    points: 347,
    wins: 11,
    teams: [team('mercedes', 'Mercedes')],
  }),
];

const CAREER: readonly CareerResult[] = [
  careerResult({ positionText: '1', position: 1, grid: 1 }),
  careerResult({ positionText: '2', position: 2, grid: 3 }),
  careerResult({ positionText: 'R', position: 15, grid: 1 }),
  careerResult({ positionText: '9', position: 9, grid: 12 }),
];

describe('DriverProfileViewModel', () => {
  const getInfo = vi.fn();
  const getSeasons = vi.fn();
  const getCareer = vi.fn();
  const getSprints = vi.fn();
  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  const idParam = (id: string | null) => convertToParamMap(id === null ? {} : { id });
  const settle = () => TestBed.inject(ApplicationRef).whenStable();

  function setup(id: string | null = 'hamilton') {
    params = new BehaviorSubject(idParam(id));
    TestBed.configureTestingModule({
      providers: [
        DriverProfileViewModel,
        {
          provide: DriverProfileRepository,
          useValue: { getInfo, getSeasons, getCareer, getSprints },
        },
        {
          provide: ActivatedRoute,
          useValue: { paramMap: params.asObservable(), snapshot: { paramMap: params.value } },
        },
      ],
    });
  }

  async function create(id?: string | null) {
    setup(id);
    const viewModel = TestBed.inject(DriverProfileViewModel);
    await settle();
    return viewModel;
  }

  /** Advances the cycles by hand: a request that stays pending keeps the app from being stable. */
  async function createWhilePending(id?: string | null) {
    setup(id);
    const viewModel = TestBed.inject(DriverProfileViewModel);
    for (let cycle = 0; cycle < 4; cycle++) {
      TestBed.tick();
      await Promise.resolve();
    }
    return viewModel;
  }

  beforeEach(() => {
    getInfo.mockReset().mockImplementation((id: string) => of(info(id)));
    getSeasons.mockReset().mockImplementation(() => of(SEASONS));
    getCareer.mockReset().mockImplementation(() => of(CAREER));
    getSprints.mockReset().mockImplementation(() => of([]));
  });

  describe('the driver', () => {
    it('is loading while the data is being fetched', async () => {
      getInfo.mockReturnValue(new Subject());

      const viewModel = await createWhilePending();

      expect(viewModel.state()).toBe('loading');
      expect(viewModel.info()).toBeNull();
    });

    it('is found by the identifier of the address', async () => {
      const viewModel = await create('hamilton');

      expect(getInfo).toHaveBeenCalledExactlyOnceWith('hamilton');
      expect(viewModel.state()).toBe('ready');
      expect(viewModel.info()?.name).toBe('Lewis Hamilton');
    });

    it('is not found when the data service does not know the driver', async () => {
      getInfo.mockReturnValue(of(null));

      const viewModel = await create('nobody');

      expect(viewModel.state()).toBe('not-found');
      expect(viewModel.info()).toBeNull();
    });

    it('is not found, without asking for anything, when the address is not valid', async () => {
      for (const id of ['a b', 'a/b', null]) {
        TestBed.resetTestingModule();
        getInfo.mockClear();

        const viewModel = await create(id);

        expect(viewModel.state(), String(id)).toBe('not-found');
        expect(getInfo).not.toHaveBeenCalled();
      }
    });

    it('reports the kind of error when it cannot be loaded, and recovers on retry', async () => {
      getInfo.mockReturnValueOnce(throwError(() => new ApiError('rate-limited', 429)));
      const viewModel = await create();
      expect(viewModel.state()).toBe('error');
      expect(viewModel.errorKind()).toBe('rate-limited');

      viewModel.retry();
      await settle();

      expect(viewModel.state()).toBe('ready');
      expect(viewModel.errorKind()).toBeNull();
    });
  });

  describe('what else is asked for', () => {
    it('is the seasons and the career, with the identifier of the driver that was found', async () => {
      await create('hamilton');

      expect(getSeasons).toHaveBeenCalledExactlyOnceWith('hamilton');
      expect(getCareer).toHaveBeenCalledExactlyOnceWith('hamilton');
    });

    it('is nothing when the driver does not exist', async () => {
      getInfo.mockReturnValue(of(null));

      await create('nobody');

      expect(getSeasons).not.toHaveBeenCalled();
      expect(getCareer).not.toHaveBeenCalled();
    });

    it('is nothing when the driver cannot be loaded', async () => {
      getInfo.mockReturnValue(throwError(() => new ApiError('network')));

      await create();

      expect(getSeasons).not.toHaveBeenCalled();
      expect(getCareer).not.toHaveBeenCalled();
    });

    it('is asked for again when the page moves to another driver', async () => {
      await create('hamilton');

      params.next(idParam('alonso'));
      await settle();

      expect(getInfo).toHaveBeenLastCalledWith('alonso');
      expect(getSeasons).toHaveBeenLastCalledWith('alonso');
      expect(getCareer).toHaveBeenLastCalledWith('alonso');
    });
  });

  describe('the seasons', () => {
    it('are listed with the most recent first', async () => {
      const viewModel = await create();

      expect(viewModel.seasons().map((s) => s.season)).toEqual([2020, 2008, 2007]);
      expect(viewModel.seasonsState()).toBe('ready');
    });

    it('give the championships won and the points of the whole career', async () => {
      const viewModel = await create();

      expect(viewModel.titles()).toBe(2);
      expect(viewModel.totalPoints()).toBe(554);
    });

    it('give the team of the most recent season', async () => {
      const viewModel = await create();

      expect(viewModel.currentTeam()).toEqual(team('mercedes', 'Mercedes'));
    });

    it('are loading while they are being fetched', async () => {
      getSeasons.mockReturnValue(new Subject());

      const viewModel = await createWhilePending();

      expect(viewModel.state()).toBe('ready');
      expect(viewModel.seasonsState()).toBe('loading');
      expect(viewModel.titles()).toBeNull();
      expect(viewModel.totalPoints()).toBeNull();
      expect(viewModel.currentTeam()).toBeNull();
    });

    it('can fail without hiding the driver, and recover on retry', async () => {
      getSeasons.mockReturnValueOnce(throwError(() => new ApiError('network')));
      const viewModel = await create();

      expect(viewModel.state()).toBe('ready');
      expect(viewModel.seasonsState()).toBe('error');
      expect(viewModel.seasonsErrorKind()).toBe('network');
      expect(viewModel.seasons()).toEqual([]);

      viewModel.retrySeasons();
      await settle();

      expect(viewModel.seasonsState()).toBe('ready');
      expect(viewModel.seasonsErrorKind()).toBeNull();
      expect(viewModel.seasons()).toHaveLength(3);
    });

    it('are ready and empty for a driver without seasons', async () => {
      getSeasons.mockReturnValue(of([]));

      const viewModel = await create();

      expect(viewModel.seasonsState()).toBe('ready');
      expect(viewModel.seasons()).toEqual([]);
      expect(viewModel.titles()).toBe(0);
      expect(viewModel.totalPoints()).toBe(0);
      expect(viewModel.currentTeam()).toBeNull();
    });
  });

  describe('the career', () => {
    it('gives the totals counted on every race', async () => {
      const viewModel = await create();

      expect(viewModel.stats()).toEqual({
        starts: 4,
        wins: 1,
        podiums: 2,
        poles: 2,
        retirements: 1,
      });
      expect(viewModel.careerState()).toBe('ready');
    });

    it('has no totals while it is being fetched', async () => {
      getCareer.mockReturnValue(new Subject());

      const viewModel = await createWhilePending();

      expect(viewModel.careerState()).toBe('loading');
      expect(viewModel.stats()).toBeNull();
    });

    it('can fail without hiding the driver, and recover on retry', async () => {
      getCareer.mockReturnValueOnce(throwError(() => new ApiError('rate-limited', 429)));
      const viewModel = await create();

      expect(viewModel.state()).toBe('ready');
      expect(viewModel.careerState()).toBe('error');
      expect(viewModel.careerErrorKind()).toBe('rate-limited');
      expect(viewModel.stats()).toBeNull();

      viewModel.retryCareer();
      await settle();

      expect(viewModel.careerState()).toBe('ready');
      expect(viewModel.stats()?.starts).toBe(4);
    });

    it('gives all zeros for a driver without races', async () => {
      getCareer.mockReturnValue(of([]));

      const viewModel = await create();

      expect(viewModel.stats()).toEqual({
        starts: 0,
        wins: 0,
        podiums: 0,
        poles: 0,
        retirements: 0,
      });
    });
  });

  describe('the race history', () => {
    const raceIn = (season: number, round: number) =>
      careerResult({ season, round, raceName: `${season} round ${round}` });

    /** The career as the data layer gives it: oldest first. */
    const HAMILTON_CAREER: readonly CareerResult[] = [
      raceIn(2007, 1),
      raceIn(2007, 2),
      raceIn(2008, 1),
      raceIn(2020, 1),
      raceIn(2020, 2),
      raceIn(2020, 3),
    ];
    const ALONSO_CAREER: readonly CareerResult[] = [
      raceIn(2007, 5),
      raceIn(2012, 1),
      raceIn(2015, 4),
    ];

    beforeEach(() => {
      getCareer.mockImplementation((id: string) =>
        of(id === 'alonso' ? ALONSO_CAREER : HAMILTON_CAREER),
      );
    });

    it('lists the seasons in which the driver raced, the most recent first', async () => {
      const viewModel = await create();

      expect(viewModel.raceSeasons()).toEqual([2020, 2008, 2007]);
    });

    it('shows the most recent season at first, with its races in round order', async () => {
      const viewModel = await create();

      expect(viewModel.selectedRaceSeason()).toBe(2020);
      expect(viewModel.races().map((race) => race.raceName)).toEqual([
        '2020 round 1',
        '2020 round 2',
        '2020 round 3',
      ]);
    });

    it('shows the races of the season the user chooses', async () => {
      const viewModel = await create();

      viewModel.selectRaceSeason(2007);

      expect(viewModel.selectedRaceSeason()).toBe(2007);
      expect(viewModel.races().map((race) => race.round)).toEqual([1, 2]);
    });

    it('ignores a season in which the driver did not race', async () => {
      const viewModel = await create();

      viewModel.selectRaceSeason(1999);

      expect(viewModel.selectedRaceSeason()).toBe(2020);
    });

    it('does not remember an ignored choice for a driver who did race that season', async () => {
      const viewModel = await create('hamilton');
      // Hamilton did not race in 2012, so the choice is ignored. Alonso did, but not as his latest.
      viewModel.selectRaceSeason(2012);

      params.next(idParam('alonso'));
      await settle();

      expect(viewModel.selectedRaceSeason()).toBe(2015);
      expect(viewModel.raceSeasons()).toEqual([2015, 2012, 2007]);
    });

    it('goes back to the most recent season when the page moves to another driver', async () => {
      const viewModel = await create('hamilton');
      viewModel.selectRaceSeason(2007);

      params.next(idParam('alonso'));
      await settle();

      expect(viewModel.selectedRaceSeason()).toBe(2015);
    });

    it('has nothing to show while the career is being fetched', async () => {
      getCareer.mockReturnValue(new Subject());

      const viewModel = await createWhilePending();

      expect(viewModel.raceSeasons()).toEqual([]);
      expect(viewModel.selectedRaceSeason()).toBeNull();
      expect(viewModel.races()).toEqual([]);
    });

    it('has nothing to show when the career cannot be loaded', async () => {
      getCareer.mockReturnValue(throwError(() => new ApiError('network')));

      const viewModel = await create();

      expect(viewModel.selectedRaceSeason()).toBeNull();
      expect(viewModel.races()).toEqual([]);
    });

    it('has nothing to show for a driver without races', async () => {
      getCareer.mockReturnValue(of([]));

      const viewModel = await create();

      expect(viewModel.raceSeasons()).toEqual([]);
      expect(viewModel.selectedRaceSeason()).toBeNull();
      expect(viewModel.races()).toEqual([]);
    });
  });

  describe('the evolution of the points', () => {
    const raceIn = (season: number, round: number, points: number) =>
      careerResult({ season, round, raceName: `${season} round ${round}`, points });

    /** The career as the data layer gives it: oldest first. */
    const HAMILTON_CAREER: readonly CareerResult[] = [
      raceIn(2007, 1, 10),
      raceIn(2007, 2, 8),
      raceIn(2020, 1, 25),
      raceIn(2020, 2, 18),
      raceIn(2020, 3, 15),
    ];
    const SPRINTS: readonly SprintPoints[] = [{ season: 2020, round: 2, points: 3 }];

    beforeEach(() => {
      getCareer.mockImplementation(() => of(HAMILTON_CAREER));
      getSprints.mockImplementation(() => of(SPRINTS));
    });

    it('asks for the sprints of the driver that was found', async () => {
      await create('hamilton');

      expect(getSprints).toHaveBeenCalledExactlyOnceWith('hamilton');
    });

    it('does not ask for them when the driver does not exist or cannot be loaded', async () => {
      getInfo.mockReturnValue(of(null));
      await create('nobody');
      expect(getSprints).not.toHaveBeenCalled();

      TestBed.resetTestingModule();
      getInfo.mockReturnValue(throwError(() => new ApiError('network')));
      await create();
      expect(getSprints).not.toHaveBeenCalled();
    });

    it('adds up the points of the selected season, race and sprint together', async () => {
      const viewModel = await create();

      expect(viewModel.evolution().map((p) => p.total)).toEqual([25, 46, 61]);
      expect(viewModel.evolutionState()).toBe('ready');
    });

    it('follows the season that is chosen', async () => {
      const viewModel = await create();

      viewModel.selectRaceSeason(2007);

      expect(viewModel.evolution().map((p) => p.total)).toEqual([10, 18]);
    });

    it('is asked for again when the page moves to another driver', async () => {
      await create('hamilton');

      params.next(idParam('alonso'));
      await settle();

      expect(getSprints).toHaveBeenLastCalledWith('alonso');
    });

    it('is loading while the sprints are being fetched', async () => {
      getSprints.mockReturnValue(new Subject());

      const viewModel = await createWhilePending();

      expect(viewModel.evolutionState()).toBe('loading');
      expect(viewModel.evolution()).toEqual([]);
    });

    it('is loading while the career is being fetched', async () => {
      getCareer.mockReturnValue(new Subject());

      const viewModel = await createWhilePending();

      expect(viewModel.evolutionState()).toBe('loading');
      expect(viewModel.evolution()).toEqual([]);
    });

    it('is an error, without points, when the sprints cannot be loaded, and recovers on retry', async () => {
      getSprints.mockReturnValueOnce(throwError(() => new ApiError('rate-limited', 429)));
      const viewModel = await create();

      expect(viewModel.state()).toBe('ready');
      expect(viewModel.evolutionState()).toBe('error');
      expect(viewModel.sprintsErrorKind()).toBe('rate-limited');
      expect(viewModel.evolution()).toEqual([]);

      viewModel.retrySprints();
      await settle();

      expect(viewModel.evolutionState()).toBe('ready');
      expect(viewModel.sprintsErrorKind()).toBeNull();
      expect(viewModel.evolution().map((p) => p.total)).toEqual([25, 46, 61]);
    });

    it('is an error when the career cannot be loaded', async () => {
      getCareer.mockReturnValue(throwError(() => new ApiError('network')));

      const viewModel = await create();

      expect(viewModel.evolutionState()).toBe('error');
      expect(viewModel.evolution()).toEqual([]);
    });

    it('is ready and empty for a driver without races', async () => {
      getCareer.mockReturnValue(of([]));
      getSprints.mockReturnValue(of([]));

      const viewModel = await create();

      expect(viewModel.evolutionState()).toBe('ready');
      expect(viewModel.evolution()).toEqual([]);
    });
  });
});
