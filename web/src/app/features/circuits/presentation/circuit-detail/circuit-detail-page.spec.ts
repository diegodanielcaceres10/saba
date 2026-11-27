import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { Subject, of, throwError } from 'rxjs';
import { ApiError } from '@core/api/jolpica/api-error';
import { LanguageService } from '@core/i18n/language.service';
import { provideAppTranslations } from '@core/i18n/testing/provide-app-translations';
import { openStreetMapEmbedUrl, openStreetMapUrl } from '@shared/maps/open-street-map';
import { Circuit } from '../../domain/circuit';
import { CircuitEdition } from '../../domain/circuit-edition';
import { CircuitHistoryRepository } from '../../domain/circuit-history.repository';
import { CircuitsRepository } from '../../domain/circuits.repository';
import { circuit } from '../../domain/testing/circuit-builder';
import { CircuitDetailPage } from './circuit-detail-page';

const MONZA = circuit({
  id: 'monza',
  name: 'Autodromo Nazionale di Monza',
  locality: 'Monza',
  country: 'Italy',
  latitude: 45.6156,
  longitude: 9.28111,
});
const CIRCUITS: readonly Circuit[] = [MONZA, circuit({ id: 'imola', name: 'Imola Circuit' })];

const edition = (season: number, round = 14): CircuitEdition => ({
  season,
  round,
  name: `Italian Grand Prix ${season}`,
  date: `${season}-09-03`,
  winner: { driver: { id: 'w', name: `Winner ${season}` }, team: { id: 't', name: 'Team' } },
});

describe('CircuitDetailPage', () => {
  const getCircuits = vi.fn();
  const getEditions = vi.fn();

  beforeEach(() => {
    localStorage.clear();
    getCircuits.mockReset().mockImplementation(() => of(CIRCUITS));
    getEditions.mockReset().mockImplementation(() => of([edition(2022), edition(2023)]));
    TestBed.configureTestingModule({
      providers: [
        provideAppTranslations(),
        provideRouter([{ path: 'circuits/:id', component: CircuitDetailPage }]),
        { provide: CircuitsRepository, useValue: { getCircuits } },
        { provide: CircuitHistoryRepository, useValue: { getEditions } },
      ],
    });
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.lang = '';
  });

  async function open(url = '/circuits/monza') {
    const harness = await RouterTestingHarness.create(url);
    await harness.fixture.whenStable();
    const el = harness.routeNativeElement as HTMLElement;
    return {
      harness,
      el,
      text: () => el.textContent?.replace(/\s+/g, ' ') ?? '',
      backLink: () => el.querySelector('a[href="/circuits"]'),
      button: (label: string) =>
        Array.from(el.querySelectorAll('button')).find((b) => b.textContent?.trim() === label) ??
        null,
    };
  }

  it('shows a loading message while the catalog is being fetched', async () => {
    getCircuits.mockReturnValue(new Subject());

    const harness = await RouterTestingHarness.create('/circuits/monza');
    harness.fixture.detectChanges();

    const el = harness.routeNativeElement as HTMLElement;
    expect(el.querySelector('[role="status"]')?.textContent?.trim()).toBe('Loading the circuit…');
  });

  it('names the circuit, with the flag of its country as decoration', async () => {
    const { el } = await open();

    expect(el.querySelector('h1')?.textContent).toContain('Autodromo Nazionale di Monza');
    expect(el.querySelector('h1 [aria-hidden="true"]')?.textContent).toBe('🇮🇹');
  });

  it('separates the flag from the name with spacing, as a text space would be dropped', async () => {
    const { el } = await open();

    expect(el.querySelector('h1 [aria-hidden="true"]')?.classList.contains('mr-1.5')).toBe(true);
  });

  it('shows the city and the country', async () => {
    const { text } = await open();

    expect(text()).toContain('Monza, Italy');
  });

  it('offers a way back to the catalog', async () => {
    const { backLink } = await open();

    expect(backLink()?.textContent).toContain('Back to circuits');
  });

  describe('location', () => {
    it('shows the coordinates', async () => {
      const { text } = await open();

      expect(text()).toContain('Coordinates');
      expect(text()).toContain('45.6156, 9.2811');
    });

    it('shows an embedded map centered on them, without being asked', async () => {
      const { el } = await open();

      const frame = el.querySelector('iframe')!;
      expect(frame.getAttribute('src')).toBe(openStreetMapEmbedUrl(45.6156, 9.28111));
      expect(frame.getAttribute('title')).toBe('Map of Autodromo Nazionale di Monza');
    });

    it('links to the full map in a new tab without leaking the page', async () => {
      const { el } = await open();

      const link = el.querySelector('a[target="_blank"]')!;
      expect(link.getAttribute('href')).toBe(openStreetMapUrl(45.6156, 9.28111));
      expect(link.getAttribute('rel')).toBe('noopener noreferrer');
      expect(link.textContent?.trim()).toBe('Open in OpenStreetMap');
    });
  });

  describe('Grand Prix history', () => {
    it('lists every edition held at the circuit, the most recent first', async () => {
      const { el } = await open();

      const years = Array.from(el.querySelectorAll('[data-testid="year"]')).map((a) =>
        a.textContent?.trim(),
      );
      expect(years).toEqual(['2023', '2022']);
      expect(el.querySelector('table caption')?.textContent?.trim()).toBe(
        'Grand Prix held at this circuit',
      );
      expect(getEditions).toHaveBeenCalledExactlyOnceWith('monza');
    });

    it('links each edition to its own page', async () => {
      const { el } = await open();

      expect(el.querySelector('[data-testid="year"]')?.getAttribute('href')).toBe(
        '/calendar/2023/14',
      );
    });

    it('shows a loading message while it is being fetched', async () => {
      getEditions.mockReturnValue(new Subject());
      const harness = await RouterTestingHarness.create('/circuits/monza');
      for (let cycle = 0; cycle < 4; cycle++) {
        harness.fixture.detectChanges();
        await Promise.resolve();
      }

      const el = harness.routeNativeElement as HTMLElement;
      expect(el.textContent).toContain('Loading the history…');
      expect(el.querySelector('h1')).not.toBeNull();
    });

    it('says so when the circuit has no edition with a result', async () => {
      getEditions.mockReturnValue(of([]));

      const { text, el } = await open();

      expect(text()).toContain('No Grand Prix with a result has been held at this circuit yet.');
      expect(el.querySelector('table')).toBeNull();
    });

    it('can fail without hiding the circuit, and can be retried', async () => {
      getEditions.mockReturnValueOnce(throwError(() => new ApiError('rate-limited', 429)));
      const { harness, el, button } = await open();
      expect(el.querySelector('h1')).not.toBeNull();
      expect(el.querySelector('[role="alert"]')?.textContent).toContain(
        'Too many requests were sent to the data service.',
      );

      button('Try again')!.click();
      await harness.fixture.whenStable();

      expect(el.querySelector('[role="alert"]')).toBeNull();
      expect(el.querySelectorAll('tbody tr')).toHaveLength(2);
    });
  });

  describe('a circuit that cannot be found', () => {
    it('says so when the catalog does not have it, and still offers the way back', async () => {
      const { text, backLink } = await open('/circuits/unknown');

      expect(text()).toContain('This circuit could not be found.');
      expect(backLink()).not.toBeNull();
    });

    it('says so when the address is not valid, without asking for anything', async () => {
      const { text } = await open('/circuits/a%20b');

      expect(text()).toContain('This circuit could not be found.');
      expect(getCircuits).not.toHaveBeenCalled();
      expect(getEditions).not.toHaveBeenCalled();
    });

    it('does not ask for the history of a circuit that does not exist', async () => {
      await open('/circuits/unknown');

      expect(getEditions).not.toHaveBeenCalled();
    });
  });

  describe('when the catalog cannot be loaded', () => {
    it('explains the problem and offers to try again', async () => {
      getCircuits.mockReturnValue(throwError(() => new ApiError('network')));

      const { el } = await open();

      expect(el.querySelector('[role="alert"]')?.textContent).toContain(
        'The data service could not be reached.',
      );
    });

    it('shows the circuit after a successful retry', async () => {
      getCircuits.mockReturnValueOnce(throwError(() => new ApiError('network')));
      const { harness, el, button } = await open();

      button('Try again')!.click();
      await harness.fixture.whenStable();

      expect(el.querySelector('[role="alert"]')).toBeNull();
      expect(el.querySelector('h1')?.textContent).toContain('Autodromo Nazionale di Monza');
    });
  });

  it('follows the language chosen by the user', async () => {
    const { harness, backLink, text } = await open();

    await TestBed.inject(LanguageService).select('es');
    await harness.fixture.whenStable();

    expect(backLink()?.textContent).toContain('Volver a circuitos');
    expect(text()).toContain('45,6156, 9,2811');
    expect(text()).toContain('Historial de Grandes Premios');
  });
});
