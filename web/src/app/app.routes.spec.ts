import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { TranslocoService } from '@jsverse/transloco';
import { NEVER, of } from 'rxjs';
import { JolpicaApi } from '@core/api/jolpica/jolpica-api';
import { CircuitHistoryRepository, JolpicaCircuitHistoryRepository } from '@features/circuits';
import { DriversRepository } from '@features/drivers';
import { STANDARD_WEEKEND } from './features/calendar/data/testing/calendar.fixtures';
import { WINNER } from './features/calendar/data/testing/results.fixtures';
import { EDITION_2023 } from './features/circuits/data/testing/circuit-history.fixtures';
import { ALBERT_PARK } from './features/circuits/data/testing/circuits.fixtures';
import {
  HAMILTON,
  RACE_WIN as CAREER_RACE,
  SEASON_2020,
} from './features/drivers/data/testing/driver-profile.fixtures';
import { SeasonRepository } from '@features/seasons';
import { provideAppTranslations } from '@core/i18n/testing/provide-app-translations';
import { NAV_ITEMS } from '@core/navigation/nav-items';
import en from '../../public/i18n/en.json';
import es from '../../public/i18n/es.json';
import { routes } from './app.routes';

describe('app routes', () => {
  beforeEach(() => {
    // Features that load data get gateways that never answer: these tests only check routing.
    TestBed.configureTestingModule({
      providers: [
        provideAppTranslations(),
        provideRouter(routes),
        { provide: JolpicaApi, useValue: { get: () => NEVER } },
        { provide: SeasonRepository, useValue: { getSeasons: () => NEVER } },
        { provide: DriversRepository, useValue: { getStandings: () => NEVER } },
        { provide: CircuitHistoryRepository, useClass: JolpicaCircuitHistoryRepository },
      ],
    });
  });

  it('redirects the root path to the overview', async () => {
    await RouterTestingHarness.create('/');

    expect(TestBed.inject(Router).url).toBe('/overview');
  });

  it('redirects unknown paths to the overview', async () => {
    await RouterTestingHarness.create('/does-not-exist');

    expect(TestBed.inject(Router).url).toBe('/overview');
  });

  const titles = (translations: typeof en) =>
    translations.pages as unknown as Record<string, { title: string }>;

  async function headingOf(url: string): Promise<string | undefined> {
    const harness = await RouterTestingHarness.create(url);
    harness.fixture.detectChanges();
    const root = harness.routeNativeElement as HTMLElement;
    return root.querySelector('main h1')?.textContent?.trim();
  }

  for (const item of NAV_ITEMS) {
    it(`renders the ${item.path} page inside the shell`, async () => {
      const harness = await RouterTestingHarness.create(`/${item.path}`);
      harness.fixture.detectChanges();

      const root = harness.routeNativeElement as HTMLElement;
      expect(root.querySelector('main h1')?.textContent?.trim()).toBe(titles(en)[item.path].title);
      expect(root.querySelector('nav')).not.toBeNull();
    });
  }

  it('renders pages in the active language', async () => {
    TestBed.inject(TranslocoService).setActiveLang('es');

    expect(await headingOf('/drivers')).toBe(titles(es as unknown as typeof en)['drivers'].title);
  });

  describe('Grand Prix detail', () => {
    async function open(url: string) {
      const harness = await RouterTestingHarness.create(url);
      harness.fixture.detectChanges();
      return harness.routeNativeElement as HTMLElement;
    }

    it('opens from a direct link, inside the shell', async () => {
      const root = await open('/calendar/2024/3');

      expect(root.querySelector('nav')).not.toBeNull();
      expect(root.querySelector('main [role="status"]')?.textContent?.trim()).toBe(
        'Loading the Grand Prix…',
      );
    });

    it('shows the results and the history, with every layer wired to the real repositories', async () => {
      const meta = { series: 'f1', url: 'u', limit: '100', offset: '0', total: '1' };
      const answers: Record<string, unknown> = {
        '2024/races': { ...meta, RaceTable: { Races: [STANDARD_WEEKEND] } },
        '2024/3/results': { ...meta, RaceTable: { Races: [{ Results: [WINNER] }] } },
        'circuits/albert_park/results/1': { ...meta, RaceTable: { Races: [EDITION_2023] } },
      };
      TestBed.overrideProvider(JolpicaApi, {
        useValue: { get: (path: string) => of(answers[path]) },
      });

      const harness = await RouterTestingHarness.create('/calendar/2024/3');
      await harness.fixture.whenStable();

      const root = harness.routeNativeElement as HTMLElement;
      expect(root.querySelector('main h1')?.textContent).toContain('Australian Grand Prix');
      expect(root.querySelector('main [data-testid="name"]')?.textContent?.trim()).toBe(
        'Max Verstappen',
      );
      expect(root.querySelector('main [data-testid="year"]')?.textContent?.trim()).toBe('2023');
    });

    it('keeps Calendar highlighted in the menu', async () => {
      const root = await open('/calendar/2024/3');

      const current = root.querySelectorAll('nav a[aria-current="page"]');
      expect(current).toHaveLength(1);
      expect(current[0].textContent?.trim()).toBe('Calendar');
    });

    it('does not break on an address that is not a Grand Prix', async () => {
      const root = await open('/calendar/abcd/1');

      expect(root.querySelector('main')?.textContent).toContain(
        'This Grand Prix could not be found.',
      );
    });

    it('does not take over the calendar itself', async () => {
      const root = await open('/calendar');

      expect(root.querySelector('main h1')?.textContent?.trim()).toBe('Calendar');
    });
  });

  describe('Circuit detail', () => {
    async function open(url: string) {
      const harness = await RouterTestingHarness.create(url);
      harness.fixture.detectChanges();
      return harness.routeNativeElement as HTMLElement;
    }

    it('opens from a direct link, inside the shell', async () => {
      const root = await open('/circuits/monza');

      expect(root.querySelector('nav')).not.toBeNull();
      expect(root.querySelector('main [role="status"]')?.textContent?.trim()).toBe(
        'Loading the circuit…',
      );
    });

    it('keeps Circuits highlighted in the menu', async () => {
      const root = await open('/circuits/monza');

      const current = root.querySelectorAll('nav a[aria-current="page"]');
      expect(current).toHaveLength(1);
      expect(current[0].textContent?.trim()).toBe('Circuits');
    });

    it('does not break on an address that is not a circuit', async () => {
      const root = await open('/circuits/a%20b');

      expect(root.querySelector('main')?.textContent).toContain('This circuit could not be found.');
    });

    it('does not take over the catalog itself', async () => {
      const root = await open('/circuits');

      expect(root.querySelector('main h1')?.textContent?.trim()).toBe('Circuits');
    });

    it('shows the circuit and its history, with every layer wired to the real repositories', async () => {
      const meta = { series: 'f1', url: 'u', limit: '100', offset: '0', total: '1' };
      const answers: Record<string, unknown> = {
        circuits: { ...meta, CircuitTable: { Circuits: [ALBERT_PARK] } },
        'circuits/albert_park/results/1': { ...meta, RaceTable: { Races: [EDITION_2023] } },
      };
      TestBed.overrideProvider(JolpicaApi, {
        useValue: { get: (path: string) => of(answers[path]) },
      });

      const harness = await RouterTestingHarness.create('/circuits/albert_park');
      await harness.fixture.whenStable();

      const root = harness.routeNativeElement as HTMLElement;
      expect(root.querySelector('main h1')?.textContent).toContain(
        'Albert Park Grand Prix Circuit',
      );
      expect(root.querySelector('main [data-testid="year"]')?.textContent?.trim()).toBe('2023');
    });
  });

  describe('Driver profile', () => {
    async function open(url: string) {
      const harness = await RouterTestingHarness.create(url);
      harness.fixture.detectChanges();
      return harness.routeNativeElement as HTMLElement;
    }

    it('opens from a direct link, inside the shell', async () => {
      const root = await open('/drivers/hamilton');

      expect(root.querySelector('nav')).not.toBeNull();
      expect(root.querySelector('main [role="status"]')?.textContent?.trim()).toBe(
        'Loading the driver…',
      );
    });

    it('keeps Drivers highlighted in the menu', async () => {
      const root = await open('/drivers/hamilton');

      const current = root.querySelectorAll('nav a[aria-current="page"]');
      expect(current).toHaveLength(1);
      expect(current[0].textContent?.trim()).toBe('Drivers');
    });

    it('does not break on an address that is not a driver', async () => {
      const root = await open('/drivers/a%20b');

      expect(root.querySelector('main')?.textContent).toContain('This driver could not be found.');
    });

    it('does not take over the list of drivers itself', async () => {
      const root = await open('/drivers');

      expect(root.querySelector('main h1')?.textContent?.trim()).toBe('Drivers');
    });

    it('shows the driver, his totals and his seasons, with every layer wired to the real repositories', async () => {
      const meta = { series: 'f1', url: 'u', limit: '100', offset: '0', total: '1' };
      const answers: Record<string, unknown> = {
        'drivers/hamilton': { ...meta, DriverTable: { Drivers: [HAMILTON] } },
        'drivers/hamilton/seasons': { ...meta, SeasonTable: { Seasons: [{ season: '2020' }] } },
        '2020/drivers/hamilton/driverstandings': {
          ...meta,
          StandingsTable: { StandingsLists: [SEASON_2020] },
        },
        'drivers/hamilton/results': { ...meta, RaceTable: { Races: [CAREER_RACE] } },
        'drivers/hamilton/sprint': { ...meta, total: '0', RaceTable: { Races: [] } },
      };
      TestBed.overrideProvider(JolpicaApi, {
        useValue: { get: (path: string) => of(answers[path]) },
      });

      const harness = await RouterTestingHarness.create('/drivers/hamilton');
      await harness.fixture.whenStable();

      const root = harness.routeNativeElement as HTMLElement;
      expect(root.querySelector('main h1')?.textContent?.trim()).toBe('Lewis Hamilton');
      expect(
        root
          .querySelector('main [data-testid="stat-wins"] [data-testid="value"]')
          ?.textContent?.trim(),
      ).toBe('1');
      expect(root.querySelector('main [data-testid="season"]')?.textContent?.trim()).toBe('2020');
      expect(root.querySelector('main app-points-chart svg')).not.toBeNull();
    });
  });
});
