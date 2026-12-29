import { TestBed } from '@angular/core/testing';
import { LanguageService } from '@core/i18n/language.service';
import { provideAppTranslations } from '@core/i18n/testing/provide-app-translations';
import { EvolutionPoint } from '../../domain/driver-profile';
import { PointsChart } from './points-chart';

const point = (
  round: number,
  total: number,
  points = 10,
  raceName = `Round ${round}`,
): EvolutionPoint => ({
  round,
  raceName,
  points,
  total,
});
const SEASON = [
  point(1, 25, 25, 'Austrian Grand Prix'),
  point(2, 46, 21, 'Styrian Grand Prix'),
  point(3, 61, 15, 'Hungarian Grand Prix'),
];

describe('PointsChart', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideAppTranslations()] });
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.lang = '';
  });

  async function render(points: readonly EvolutionPoint[], locale = 'en') {
    const fixture = TestBed.createComponent(PointsChart);
    fixture.componentRef.setInput('points', points);
    fixture.componentRef.setInput('locale', locale);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const all = (selector: string) => Array.from(el.querySelectorAll(selector));
    const attr = (element: Element, name: string) => Number(element.getAttribute(name));
    return { el, all, attr, dots: () => all('[data-testid="dot"]') };
  }

  it('is a graphic described for assistive technology', async () => {
    const { el } = await render(SEASON);

    expect(el.querySelector('svg')?.getAttribute('role')).toBe('img');
    expect(el.querySelector('svg title')?.textContent?.trim()).toBe('Points by round');
    expect(el.querySelector('svg desc')?.textContent).toContain('added up round by round');
  });

  it('has one dot per round, each one reachable with the keyboard', async () => {
    const { dots } = await render(SEASON);

    expect(dots()).toHaveLength(3);
    expect(dots().every((dot) => dot.getAttribute('tabindex') === '0')).toBe(true);
  });

  it('tells the Grand Prix, the round and the total of each dot', async () => {
    const { dots } = await render(SEASON);

    expect(dots()[0].querySelector('title')?.textContent?.trim()).toBe(
      'Austrian Grand Prix, round 1: 25 points',
    );
    expect(dots()[2].querySelector('title')?.textContent?.trim()).toBe(
      'Hungarian Grand Prix, round 3: 61 points',
    );
  });

  it('puts a higher total higher up and a later round further right', async () => {
    const { dots, attr } = await render(SEASON);

    expect(attr(dots()[2], 'cy')).toBeLessThan(attr(dots()[0], 'cy'));
    expect(attr(dots()[1], 'cx')).toBeGreaterThan(attr(dots()[0], 'cx'));
    expect(attr(dots()[2], 'cx')).toBeGreaterThan(attr(dots()[1], 'cx'));
  });

  it('spaces the rounds by their number, not by their order', async () => {
    const { dots, attr } = await render([point(1, 10), point(2, 20), point(10, 30)]);

    const first = attr(dots()[1], 'cx') - attr(dots()[0], 'cx');
    const second = attr(dots()[2], 'cx') - attr(dots()[1], 'cx');
    expect(second / first).toBeCloseTo(8, 5);
  });

  describe('the vertical axis', () => {
    it('goes from zero up to a round value above the largest total', async () => {
      const { all } = await render(SEASON);

      expect(all('[data-testid="y-tick"]').map((tick) => tick.textContent?.trim())).toEqual([
        '0',
        '20',
        '40',
        '60',
        '80',
      ]);
    });

    it('still has a scale when nothing was scored', async () => {
      const { all, dots } = await render([point(1, 0, 0), point(2, 0, 0)]);

      expect(all('[data-testid="y-tick"]').map((tick) => tick.textContent?.trim())).toEqual([
        '0',
        '1',
      ]);
      expect(dots()).toHaveLength(2);
    });
  });

  describe('the line', () => {
    it('goes through every dot, and the area under it closes on the base', async () => {
      const { el } = await render(SEASON);

      const line = el.querySelector('[data-testid="line"]')!.getAttribute('d')!;
      const area = el.querySelector('[data-testid="area"]')!.getAttribute('d')!;
      expect(line.startsWith('M')).toBe(true);
      expect(line.match(/L/g)).toHaveLength(2);
      expect(area.endsWith('Z')).toBe(true);
    });

    it('is only a dot when there is a single round, in the middle of the graphic', async () => {
      const { el, dots, all, attr } = await render([point(5, 12)]);

      expect(dots()).toHaveLength(1);
      expect(el.querySelector('[data-testid="line"]')!.getAttribute('d')).not.toContain('L');
      const [grid] = all('svg line');
      const middle = (attr(grid, 'x1') + attr(grid, 'x2')) / 2;
      expect(attr(dots()[0], 'cx')).toBe(middle);
    });

    it('closes the area down to the base of the graphic, below the first and the last dot', async () => {
      const { el, all, attr, dots } = await render(SEASON);

      const baseline = Math.max(...all('svg line').map((line) => attr(line, 'y1')));
      const area = el.querySelector('[data-testid="area"]')!.getAttribute('d')!;
      const corners = [...area.matchAll(/L([\d.]+) ([\d.]+)/g)]
        .slice(-2)
        .map((m) => [Number(m[1]), Number(m[2])]);
      expect(corners).toEqual([
        [attr(dots()[2], 'cx'), baseline],
        [attr(dots()[0], 'cx'), baseline],
      ]);
    });
  });

  it('names each round under its dot', async () => {
    const { all } = await render(SEASON);

    expect(all('[data-testid="x-tick"]').map((tick) => tick.textContent?.trim())).toEqual([
      '1',
      '2',
      '3',
    ]);
  });

  describe('the table for assistive technology', () => {
    it('has a header for each column, in the active language', async () => {
      const { all } = await render(SEASON);

      expect(all('table thead th').map((th) => th.textContent?.trim())).toEqual([
        'Round',
        'Grand Prix',
        'Points',
        'Total',
      ]);
    });

    it('is visually hidden, as the graphic already shows the same to those who can see it', async () => {
      const { el } = await render(SEASON);

      expect(el.querySelector('table')?.classList.contains('sr-only')).toBe(true);
    });

    it('has the same data, one row per round', async () => {
      const { all } = await render(SEASON);

      const rows = all('table tbody tr').map((row) =>
        Array.from(row.querySelectorAll('th, td')).map((cell) => cell.textContent?.trim()),
      );
      expect(rows).toEqual([
        ['1', 'Austrian Grand Prix', '25', '25'],
        ['2', 'Styrian Grand Prix', '21', '46'],
        ['3', 'Hungarian Grand Prix', '15', '61'],
      ]);
    });

    it('writes the points with the separator of the language', async () => {
      const { all } = await render([point(1, 12.5, 12.5)], 'es');

      const cells = Array.from(all('table tbody tr')[0].querySelectorAll('td')).map((c) =>
        c.textContent?.trim(),
      );
      expect(cells.slice(-2)).toEqual(['12,5', '12,5']);
    });

    it('writes the total of each dot with the separator of the language', async () => {
      const { dots } = await render([point(1, 12.5, 12.5)], 'es');

      expect(dots()[0].querySelector('title')?.textContent).toContain('12,5');
    });
  });

  it('explains how the points are counted', async () => {
    const { el } = await render(SEASON);

    expect(el.textContent).toContain('Where only the best results counted');
  });

  it('draws nothing when there are no points', async () => {
    const { dots, el } = await render([]);

    expect(dots()).toHaveLength(0);
    expect(el.querySelector('[data-testid="line"]')).toBeNull();
  });

  it('is written in the active language', async () => {
    const fixture = TestBed.createComponent(PointsChart);
    fixture.componentRef.setInput('points', SEASON);
    fixture.componentRef.setInput('locale', 'es');
    await fixture.whenStable();

    await TestBed.inject(LanguageService).select('es');
    await fixture.whenStable();

    const el = fixture.nativeElement as HTMLElement;
    expect(el.querySelector('svg title')?.textContent?.trim()).toBe('Puntos por ronda');
    expect(el.querySelector('[data-testid="dot"] title')?.textContent?.trim()).toBe(
      'Austrian Grand Prix, ronda 1: 25 puntos',
    );
  });
});
