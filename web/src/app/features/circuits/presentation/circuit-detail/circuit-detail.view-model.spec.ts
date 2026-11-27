import { ApplicationRef } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap } from '@angular/router';
import { BehaviorSubject, Subject, of, throwError } from 'rxjs';
import { ApiError } from '@core/api/jolpica/api-error';
import { Circuit } from '../../domain/circuit';
import { CircuitEdition } from '../../domain/circuit-edition';
import { CircuitHistoryRepository } from '../../domain/circuit-history.repository';
import { CircuitsRepository } from '../../domain/circuits.repository';
import { circuit } from '../../domain/testing/circuit-builder';
import { CircuitDetailViewModel } from './circuit-detail.view-model';

const CIRCUITS: readonly Circuit[] = [
  circuit({
    id: 'monza',
    name: 'Autodromo Nazionale di Monza',
    locality: 'Monza',
    country: 'Italy',
  }),
  circuit({
    id: 'imola',
    name: 'Autodromo Enzo e Dino Ferrari',
    locality: 'Imola',
    country: 'Italy',
  }),
];

const edition = (season: number): CircuitEdition => ({
  season,
  round: 1,
  name: `Grand Prix ${season}`,
  date: `${season}-09-03`,
  winner: null,
});
/** Editions as the data layer gives them: oldest first. */
const HISTORY = [1950, 1980, 2023].map(edition);

describe('CircuitDetailViewModel', () => {
  const getCircuits = vi.fn();
  const getEditions = vi.fn();
  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  const idParam = (id: string | null) => convertToParamMap(id === null ? {} : { id });
  const settle = () => TestBed.inject(ApplicationRef).whenStable();

  function setup(id: string | null = 'monza') {
    params = new BehaviorSubject(idParam(id));
    TestBed.configureTestingModule({
      providers: [
        CircuitDetailViewModel,
        { provide: CircuitsRepository, useValue: { getCircuits } },
        { provide: CircuitHistoryRepository, useValue: { getEditions } },
        {
          provide: ActivatedRoute,
          useValue: { paramMap: params.asObservable(), snapshot: { paramMap: params.value } },
        },
      ],
    });
  }

  async function create(id?: string | null) {
    setup(id);
    const viewModel = TestBed.inject(CircuitDetailViewModel);
    await settle();
    return viewModel;
  }

  beforeEach(() => {
    getCircuits.mockReset().mockImplementation(() => of(CIRCUITS));
    getEditions.mockReset().mockImplementation(() => of(HISTORY));
  });

  describe('the circuit', () => {
    it('is loading while the catalog is being fetched', () => {
      getCircuits.mockReturnValue(new Subject());
      setup();

      const viewModel = TestBed.inject(CircuitDetailViewModel);
      TestBed.tick();

      expect(viewModel.state()).toBe('loading');
      expect(viewModel.circuit()).toBeNull();
    });

    it('is found in the catalog by its identifier', async () => {
      const viewModel = await create('imola');

      expect(viewModel.state()).toBe('ready');
      expect(viewModel.circuit()?.name).toBe('Autodromo Enzo e Dino Ferrari');
      expect(getCircuits).toHaveBeenCalledTimes(1);
    });

    it('is not found when the catalog does not have it', async () => {
      const viewModel = await create('unknown');

      expect(viewModel.state()).toBe('not-found');
      expect(viewModel.circuit()).toBeNull();
    });

    it('is not found, without asking the data service, when the address is not valid', async () => {
      for (const id of ['a b', 'a/b', null]) {
        TestBed.resetTestingModule();
        getCircuits.mockClear();

        const viewModel = await create(id);

        expect(viewModel.state(), String(id)).toBe('not-found');
        expect(getCircuits).not.toHaveBeenCalled();
      }
    });

    it('moves to another circuit without loading the catalog again', async () => {
      const viewModel = await create('monza');

      params.next(idParam('imola'));
      await settle();

      expect(viewModel.circuit()?.id).toBe('imola');
      expect(getCircuits).toHaveBeenCalledTimes(1);
    });

    it('reports the kind of error when the catalog cannot be loaded, and recovers on retry', async () => {
      getCircuits.mockReturnValueOnce(throwError(() => new ApiError('rate-limited', 429)));
      const viewModel = await create();
      expect(viewModel.state()).toBe('error');
      expect(viewModel.errorKind()).toBe('rate-limited');

      viewModel.retry();
      await settle();

      expect(viewModel.state()).toBe('ready');
      expect(viewModel.errorKind()).toBeNull();
    });
  });

  describe('the history', () => {
    it('is asked for with the identifier of the circuit that was found', async () => {
      await create('monza');

      expect(getEditions).toHaveBeenCalledExactlyOnceWith('monza');
    });

    it('lists every edition, the most recent first', async () => {
      const viewModel = await create();

      expect(viewModel.editions().map((e) => e.season)).toEqual([2023, 1980, 1950]);
      expect(viewModel.historyState()).toBe('ready');
    });

    it('is not asked for when the circuit does not exist', async () => {
      await create('unknown');

      expect(getEditions).not.toHaveBeenCalled();
    });

    it('is not asked for when the catalog cannot be loaded', async () => {
      getCircuits.mockReturnValue(throwError(() => new ApiError('network')));

      await create();

      expect(getEditions).not.toHaveBeenCalled();
    });

    it('is asked for again when the page moves to another circuit', async () => {
      await create('monza');

      params.next(idParam('imola'));
      await settle();

      expect(getEditions).toHaveBeenLastCalledWith('imola');
    });

    it('is loading while it is being fetched, whatever the circuit state', async () => {
      const response = new Subject<readonly CircuitEdition[]>();
      getEditions.mockReturnValue(response);
      setup();

      const viewModel = TestBed.inject(CircuitDetailViewModel);
      // A request that stays pending keeps the application from being stable, so the
      // cycles are advanced by hand instead of waiting for stability.
      for (let cycle = 0; cycle < 4; cycle++) {
        TestBed.tick();
        await Promise.resolve();
      }
      expect(viewModel.state()).toBe('ready');
      expect(viewModel.historyState()).toBe('loading');

      response.next(HISTORY);
      response.complete();
      await settle();
      expect(viewModel.historyState()).toBe('ready');
    });

    it('can fail without taking the circuit down, and recovers on retry', async () => {
      getEditions.mockReturnValueOnce(throwError(() => new ApiError('network')));
      const viewModel = await create();

      expect(viewModel.state()).toBe('ready');
      expect(viewModel.historyState()).toBe('error');
      expect(viewModel.historyErrorKind()).toBe('network');
      expect(viewModel.editions()).toEqual([]);

      viewModel.retryHistory();
      await settle();

      expect(viewModel.historyState()).toBe('ready');
      expect(viewModel.historyErrorKind()).toBeNull();
      expect(viewModel.editions()).toHaveLength(3);
    });

    it('is ready and empty for a circuit with no editions', async () => {
      getEditions.mockReturnValue(of([]));

      const viewModel = await create();

      expect(viewModel.historyState()).toBe('ready');
      expect(viewModel.editions()).toEqual([]);
    });
  });
});
