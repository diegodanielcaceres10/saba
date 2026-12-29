import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject, of, throwError } from 'rxjs';
import { ApiError } from '@core/api/jolpica/api-error';
import { LanguageService } from '@core/i18n/language.service';
import { provideAppTranslations } from '@core/i18n/testing/provide-app-translations';
import { Clock } from '@core/time/clock';
import { FixedClock } from '@core/time/testing/fixed-clock';
import { CareerResult, DriverInfo, SeasonStanding } from '../../domain/driver-profile';
import { DriverProfileRepository } from '../../domain/driver-profile.repository';
import { careerResult, seasonStanding, team } from '../../domain/testing/profile-builders';
import { DriverProfilePage } from './driver-profile-page';

const info = (overrides: Partial<DriverInfo> = {}): DriverInfo => ({
  id: 'hamilton',
  givenName: 'Lewis',
  familyName: 'Hamilton',
  name: 'Lewis Hamilton',
  number: 44,
  code: 'HAM',
  nationality: 'British',
  dateOfBirth: '1985-01-07',
  ...overrides,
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
    points: 98.5,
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

describe('DriverProfilePage', () => {
  const getInfo = vi.fn();
  const getSeasons = vi.fn();
  const getCareer = vi.fn();
  const getSprints = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    getInfo.mockReset().mockImplementation(() => of(info()));
    getSeasons.mockReset().mockImplementation(() => of(SEASONS));
    getCareer.mockReset().mockImplementation(() => of(CAREER));
    getSprints.mockReset().mockImplementation(() => of([]));
    TestBed.configureTestingModule({
      providers: [
        provideAppTranslations(),
        provideRouter([{ path: 'drivers/:id', component: DriverProfilePage }]),
        {
          provide: DriverProfileRepository,
          useValue: { getInfo, getSeasons, getCareer, getSprints },
        },
        { provide: Clock, useValue: new FixedClock(new Date('2025-06-01T12:00:00Z')) },
      ],
    });
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.lang = '';
  });

  async function open(url = '/drivers/hamilton') {
    const harness = await RouterTestingHarness.create(url);
    await harness.fixture.whenStable();
    const el = harness.routeNativeElement as HTMLElement;
    return {
      harness,
      el,
      text: () => el.textContent?.replace(/\s+/g, ' ') ?? '',
      backLink: () => el.querySelector('a[href="/drivers"]'),
      stat: (key: string) =>
        el.querySelector(`[data-testid="stat-${key}"] [data-testid="value"]`)?.textContent?.trim(),
      rows: () => Array.from(el.querySelectorAll('app-season-results-table tbody tr')),
      button: (label: string) =>
        Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.trim() === label) ??
        null,
    };
  }

  /** A request that stays pending keeps the app from being stable, so cycles are advanced by hand. */
  async function openWhilePending() {
    const harness = await RouterTestingHarness.create('/drivers/hamilton');
    for (let cycle = 0; cycle < 4; cycle++) {
      harness.fixture.detectChanges();
      await Promise.resolve();
    }
    const el = harness.routeNativeElement as HTMLElement;
    return { el, text: () => el.textContent?.replace(/\s+/g, ' ') ?? '' };
  }

  it('shows a loading message while the driver is being fetched', async () => {
    getInfo.mockReturnValue(new Subject());

    const { el } = await openWhilePending();

    expect(el.querySelector('[role="status"]')?.textContent?.trim()).toBe('Loading the driver…');
  });

  it('offers a way back to the list of drivers', async () => {
    const { backLink } = await open();

    expect(backLink()?.textContent).toContain('Back to drivers');
  });

  describe('the driver', () => {
    it('is named in a heading', async () => {
      const { el } = await open();

      expect(el.querySelector('h1')?.textContent?.trim()).toBe('Lewis Hamilton');
    });

    it('has his race number in place of a photo', async () => {
      const { el } = await open();

      const badge = el.querySelector('[data-testid="badge"]');
      expect(badge?.textContent?.trim()).toBe('44');
      expect(badge?.getAttribute('aria-hidden')).toBe('true');
    });

    it('has his initials when he has no number', async () => {
      getInfo.mockReturnValue(
        of(info({ number: null, givenName: 'Nino', familyName: 'Farina', name: 'Nino Farina' })),
      );

      const { el } = await open();

      expect(el.querySelector('[data-testid="badge"]')?.textContent?.trim()).toBe('NF');
    });

    it('shows the nationality, the number, the code and the current team', async () => {
      const { text } = await open();

      expect(text()).toContain('British');
      expect(text()).toContain('44');
      expect(text()).toContain('HAM');
      expect(text()).toContain('Mercedes');
    });

    it('shows the date of birth and the age', async () => {
      const { text } = await open();

      expect(text()).toContain('Born on January 7, 1985');
      expect(text()).toContain('40 years old');
    });

    it('does not show an age that cannot be worked out, such as for a date still to come', async () => {
      getInfo.mockReturnValue(of(info({ dateOfBirth: '2030-01-01' })));

      const { text } = await open();

      expect(text()).toContain('Born on');
      expect(text()).not.toContain('years old');
      expect(text()).not.toContain('null');
    });

    it('leaves out what is not known', async () => {
      getInfo.mockReturnValue(
        of(info({ number: null, code: null, dateOfBirth: null, nationality: '' })),
      );

      const { el, text } = await open();

      expect(text()).not.toContain('Born on');
      expect(el.querySelector('[data-testid="info-code"]')).toBeNull();
      expect(el.querySelector('[data-testid="info-number"]')).toBeNull();
      expect(el.querySelector('[data-testid="info-nationality"]')).toBeNull();
    });
  });

  describe('the career', () => {
    it('shows the totals of every race', async () => {
      const { stat } = await open();

      expect(stat('races')).toBe('4');
      expect(stat('wins')).toBe('1');
      expect(stat('podiums')).toBe('2');
      expect(stat('poles')).toBe('2');
      expect(stat('retirements')).toBe('1');
    });

    it('shows the championships and the points of the seasons', async () => {
      const { stat } = await open();

      expect(stat('titles')).toBe('2');
      expect(stat('points')).toBe('554.5');
    });

    it('labels each total in the active language', async () => {
      const { el } = await open();

      const labels = Array.from(el.querySelectorAll('[data-testid^="stat-"]')).map((item) =>
        item.querySelector('[data-testid="label"]')?.textContent?.trim(),
      );
      expect(labels).toEqual([
        'Races',
        'Wins',
        'Podiums',
        'Pole positions',
        'Retirements',
        'Championships',
        'Points',
      ]);
    });

    it('shows a dash for the totals that are still being fetched', async () => {
      getCareer.mockReturnValue(new Subject());

      const harness = await RouterTestingHarness.create('/drivers/hamilton');
      for (let cycle = 0; cycle < 4; cycle++) {
        harness.fixture.detectChanges();
        await Promise.resolve();
      }
      const el = harness.routeNativeElement as HTMLElement;
      const value = (key: string) =>
        el.querySelector(`[data-testid="stat-${key}"] [data-testid="value"]`)?.textContent?.trim();

      expect(value('races')).toBe('—');
      expect(value('wins')).toBe('—');
      expect(value('titles')).toBe('2');
    });

    it('can fail without hiding the driver, and can be retried', async () => {
      getCareer.mockReturnValueOnce(throwError(() => new ApiError('rate-limited', 429)));
      const { harness, el, stat, button } = await open();
      expect(el.querySelector('h1')).not.toBeNull();
      expect(el.querySelector('[role="alert"]')?.textContent).toContain(
        'Too many requests were sent to the data service.',
      );
      expect(stat('races')).toBe('—');

      button('Try again')!.click();
      await harness.fixture.whenStable();

      expect(el.querySelector('[role="alert"]')).toBeNull();
      expect(stat('races')).toBe('4');
    });
  });

  describe('the seasons', () => {
    it('are listed with the most recent first', async () => {
      const { el, rows } = await open();

      const years = Array.from(el.querySelectorAll('[data-testid="season"]')).map((c) =>
        c.textContent?.trim(),
      );
      expect(years).toEqual(['2020', '2008', '2007']);
      expect(rows()).toHaveLength(3);
    });

    it('have a title', async () => {
      const { text } = await open();

      expect(text()).toContain('Results by season');
    });

    it('show a loading message while they are being fetched', async () => {
      getSeasons.mockReturnValue(new Subject());

      const { el } = await openWhilePending();

      expect(el.textContent).toContain('Loading the seasons…');
      expect(el.querySelector('h1')).not.toBeNull();
    });

    it('say so when the driver has no championship results', async () => {
      getSeasons.mockReturnValue(of([]));

      const { text, el } = await open();

      expect(text()).toContain('This driver has no championship results.');
      expect(el.querySelector('app-season-results-table')).toBeNull();
    });

    it('can fail without hiding the driver, and can be retried', async () => {
      getSeasons.mockReturnValueOnce(throwError(() => new ApiError('network')));
      const { harness, el, stat, rows, button } = await open();
      expect(el.querySelector('h1')).not.toBeNull();
      expect(el.querySelector('[role="alert"]')?.textContent).toContain(
        'The data service could not be reached.',
      );
      expect(stat('titles')).toBe('—');
      expect(stat('points')).toBe('—');

      button('Try again')!.click();
      await harness.fixture.whenStable();

      expect(el.querySelector('[role="alert"]')).toBeNull();
      expect(rows()).toHaveLength(3);
      expect(stat('titles')).toBe('2');
    });
  });

  describe('the race history', () => {
    const raceIn = (season: number, round: number, raceName: string) =>
      careerResult({ season, round, raceName, positionText: String(round), position: round });

    /** The career as the data layer gives it: oldest first. */
    const HISTORY: readonly CareerResult[] = [
      raceIn(2007, 1, 'Australian Grand Prix'),
      raceIn(2007, 2, 'Malaysian Grand Prix'),
      raceIn(2020, 1, 'Austrian Grand Prix'),
      raceIn(2020, 2, 'Styrian Grand Prix'),
      raceIn(2020, 3, 'Hungarian Grand Prix'),
    ];

    beforeEach(() => {
      getCareer.mockImplementation(() => of(HISTORY));
    });

    const races = (el: HTMLElement) =>
      Array.from(el.querySelectorAll('[data-testid="race"]')).map((a) => a.textContent?.trim());
    const seasonSelect = (el: HTMLElement) =>
      el.querySelector('app-season-select select') as HTMLSelectElement;

    it('has a title', async () => {
      const { text } = await open();

      expect(text()).toContain('Race history');
    });

    it('offers the seasons in which the driver raced, the most recent first', async () => {
      const { el } = await open();

      const select = seasonSelect(el);
      const options = Array.from(select.querySelectorAll('option')).map((o) =>
        o.textContent?.trim(),
      );
      expect(options).toEqual(['2020', '2007']);
      expect(select.value).toBe('2020');
      expect(select.getAttribute('aria-label')).toBe('Season');
    });

    it('shows the races of the most recent season first, in round order', async () => {
      const { el } = await open();

      expect(races(el)).toEqual([
        'Austrian Grand Prix',
        'Styrian Grand Prix',
        'Hungarian Grand Prix',
      ]);
    });

    it('shows the races of the season that is chosen', async () => {
      const { harness, el } = await open();
      const select = seasonSelect(el);

      select.value = '2007';
      select.dispatchEvent(new Event('change'));
      await harness.fixture.whenStable();

      expect(races(el)).toEqual(['Australian Grand Prix', 'Malaysian Grand Prix']);
    });

    it('links each race to its own page, where the results are', async () => {
      const { el } = await open();

      expect(el.querySelector('[data-testid="race"]')?.getAttribute('href')).toBe(
        '/calendar/2020/1',
      );
    });

    it('shows a loading message while the races are being fetched', async () => {
      getCareer.mockReturnValue(new Subject());

      const { text } = await openWhilePending();

      expect(text()).toContain('Loading the races…');
      expect(text()).toContain('Race history');
    });

    it('says so when the driver has no races', async () => {
      getCareer.mockReturnValue(of([]));

      const { el, text } = await open();

      expect(text()).toContain('This driver has no race results.');
      expect(el.querySelector('app-race-history-table')).toBeNull();
      expect(el.querySelector('app-season-select')).toBeNull();
    });

    it('is left out when the career cannot be loaded, as the failure is already shown once', async () => {
      getCareer.mockReturnValue(throwError(() => new ApiError('network')));

      const { el, text } = await open();

      expect(el.querySelectorAll('[role="alert"]')).toHaveLength(1);
      expect(text()).not.toContain('Race history');
    });

    it('goes back to the most recent season when the page moves to another driver', async () => {
      const ALONSO: readonly CareerResult[] = [
        raceIn(2007, 5, 'Hungarian Grand Prix 2007'),
        raceIn(2015, 1, 'Australian Grand Prix 2015'),
      ];
      // The driver that is shown comes from the data service, so each identifier needs its own.
      getInfo.mockImplementation((id: string) => of(info({ id })));
      getCareer.mockImplementation((id: string) => of(id === 'alonso' ? ALONSO : HISTORY));
      const { harness, el } = await open();
      const select = seasonSelect(el);
      select.value = '2007';
      select.dispatchEvent(new Event('change'));
      await harness.fixture.whenStable();
      expect(races(el)).toEqual(['Australian Grand Prix', 'Malaysian Grand Prix']);

      await harness.navigateByUrl('/drivers/alonso');
      await harness.fixture.whenStable();

      expect(seasonSelect(el).value).toBe('2015');
      expect(races(el)).toEqual(['Australian Grand Prix 2015']);
    });

    it('is written in the active language', async () => {
      const { harness, el, text } = await open();

      await TestBed.inject(LanguageService).select('es');
      await harness.fixture.whenStable();

      expect(text()).toContain('Historial de carreras');
      expect(seasonSelect(el).getAttribute('aria-label')).toBe('Temporada');
    });
  });

  describe('the evolution of the points', () => {
    const raceIn = (season: number, round: number, raceName: string) =>
      careerResult({ season, round, raceName, points: 4 });

    /** The career as the data layer gives it: oldest first. */
    const HISTORY: readonly CareerResult[] = [
      raceIn(2007, 1, 'Australian Grand Prix'),
      raceIn(2007, 2, 'Malaysian Grand Prix'),
      raceIn(2020, 1, 'Austrian Grand Prix'),
      raceIn(2020, 2, 'Styrian Grand Prix'),
      raceIn(2020, 3, 'Hungarian Grand Prix'),
    ];

    beforeEach(() => {
      getCareer.mockImplementation(() => of(HISTORY));
      getSprints.mockImplementation(() => of([{ season: 2020, round: 2, points: 3 }]));
    });

    const titles = (el: HTMLElement) =>
      Array.from(el.querySelectorAll('app-points-chart [data-testid="dot"] title')).map((t) =>
        t.textContent?.trim(),
      );

    it('shows the points of the selected season, with the sprint added to its race', async () => {
      const { el } = await open();

      expect(titles(el)).toEqual([
        'Austrian Grand Prix, round 1: 4 points',
        'Styrian Grand Prix, round 2: 11 points',
        'Hungarian Grand Prix, round 3: 15 points',
      ]);
    });

    it('has a title above it', async () => {
      const { el } = await open();

      expect(el.querySelector('[data-testid="evolution-title"]')?.textContent?.trim()).toBe(
        'Points by round',
      );
    });

    it('follows the season that is chosen', async () => {
      const { harness, el } = await open();
      const select = el.querySelector('app-season-select select') as HTMLSelectElement;

      select.value = '2007';
      select.dispatchEvent(new Event('change'));
      await harness.fixture.whenStable();

      expect(titles(el)).toEqual([
        'Australian Grand Prix, round 1: 4 points',
        'Malaysian Grand Prix, round 2: 8 points',
      ]);
    });

    it('shows a loading message while the sprints are being fetched, with the races already there', async () => {
      getSprints.mockReturnValue(new Subject());

      const { el, text } = await openWhilePending();

      expect(text()).toContain('Loading the points…');
      expect(el.querySelector('app-points-chart')).toBeNull();
      expect(el.querySelectorAll('[data-testid="race"]')).toHaveLength(3);
    });

    it('explains a failure of the sprints without hiding the races, and can be retried', async () => {
      getSprints.mockReturnValueOnce(throwError(() => new ApiError('rate-limited', 429)));
      const { harness, el, button } = await open();
      expect(el.querySelector('[role="alert"]')?.textContent).toContain(
        'Too many requests were sent to the data service.',
      );
      expect(el.querySelector('app-points-chart')).toBeNull();
      expect(el.querySelectorAll('[data-testid="race"]')).toHaveLength(3);

      button('Try again')!.click();
      await harness.fixture.whenStable();

      expect(el.querySelector('[role="alert"]')).toBeNull();
      expect(titles(el)).toHaveLength(3);
    });

    it('is not shown for a driver without races', async () => {
      getCareer.mockReturnValue(of([]));

      const { el } = await open();

      expect(el.querySelector('app-points-chart')).toBeNull();
      expect(el.querySelector('[data-testid="evolution-title"]')).toBeNull();
    });

    it('is not shown, nor does it add a second failure, when the career cannot be loaded', async () => {
      getCareer.mockReturnValue(throwError(() => new ApiError('network')));

      const { el } = await open();

      expect(el.querySelector('app-points-chart')).toBeNull();
      expect(el.querySelectorAll('[role="alert"]')).toHaveLength(1);
    });

    it('writes the numbers of the chart with the separator of the active language', async () => {
      getCareer.mockReturnValue(
        of([
          careerResult({ season: 2020, round: 1, raceName: 'Austrian Grand Prix', points: 12.5 }),
        ]),
      );
      getSprints.mockReturnValue(of([]));
      const { harness, el } = await open();

      await TestBed.inject(LanguageService).select('es');
      await harness.fixture.whenStable();

      expect(titles(el)).toEqual(['Austrian Grand Prix, ronda 1: 12,5 puntos']);
    });

    it('is written in the active language', async () => {
      const { harness, el } = await open();

      await TestBed.inject(LanguageService).select('es');
      await harness.fixture.whenStable();

      expect(el.querySelector('[data-testid="evolution-title"]')?.textContent?.trim()).toBe(
        'Puntos por ronda',
      );
    });
  });

  describe('a driver that cannot be found', () => {
    it('says so when the data service does not know him, and still offers the way back', async () => {
      getInfo.mockReturnValue(of(null));

      const { text, backLink } = await open('/drivers/nobody');

      expect(text()).toContain('This driver could not be found.');
      expect(backLink()).not.toBeNull();
    });

    it('says so when the address is not valid, without asking for anything', async () => {
      const { text } = await open('/drivers/a%20b');

      expect(text()).toContain('This driver could not be found.');
      expect(getInfo).not.toHaveBeenCalled();
    });

    it('does not ask for the seasons or the career of a driver that does not exist', async () => {
      getInfo.mockReturnValue(of(null));

      await open('/drivers/nobody');

      expect(getSeasons).not.toHaveBeenCalled();
      expect(getCareer).not.toHaveBeenCalled();
    });
  });

  describe('when the driver cannot be loaded', () => {
    it('explains the problem and offers to try again', async () => {
      getInfo.mockReturnValue(throwError(() => new ApiError('network')));

      const { el } = await open();

      expect(el.querySelector('[role="alert"]')?.textContent).toContain(
        'The data service could not be reached.',
      );
    });

    it('shows the driver after a successful retry', async () => {
      getInfo.mockReturnValueOnce(throwError(() => new ApiError('network')));
      const { harness, el, button } = await open();

      button('Try again')!.click();
      await harness.fixture.whenStable();

      expect(el.querySelector('[role="alert"]')).toBeNull();
      expect(el.querySelector('h1')?.textContent?.trim()).toBe('Lewis Hamilton');
    });
  });

  it('follows the language chosen by the user', async () => {
    const { harness, backLink, text, stat } = await open();

    await TestBed.inject(LanguageService).select('es');
    await harness.fixture.whenStable();

    expect(backLink()?.textContent).toContain('Volver a pilotos');
    expect(text()).toContain('Nació el 7 de enero de 1985');
    expect(text()).toContain('40 años');
    expect(text()).toContain('Resultados por temporada');
    expect(stat('points')).toBe('554,5');
  });
});
