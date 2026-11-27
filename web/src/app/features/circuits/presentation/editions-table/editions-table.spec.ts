import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { LanguageService } from '@core/i18n/language.service';
import { provideAppTranslations } from '@core/i18n/testing/provide-app-translations';
import { CircuitEdition } from '../../domain/circuit-edition';
import { EditionsTable } from './editions-table';

const edition = (
  season: number,
  round = 1,
  winner: CircuitEdition['winner'] = {
    driver: { id: `driver_${season}`, name: `Winner ${season}` },
    team: { id: `team_${season}`, name: `Team ${season}` },
  },
): CircuitEdition => ({
  season,
  round,
  name: `Grand Prix ${season}`,
  date: `${season}-09-03`,
  winner,
});

const seasons = (from: number, count: number) =>
  Array.from({ length: count }, (_, i) => edition(from + i));

describe('EditionsTable', () => {
  beforeEach(() => {
    localStorage.clear();
    TestBed.configureTestingModule({ providers: [provideAppTranslations(), provideRouter([])] });
  });

  afterEach(() => {
    localStorage.clear();
    document.documentElement.lang = '';
  });

  async function render(editions: readonly CircuitEdition[]) {
    const fixture = TestBed.createComponent(EditionsTable);
    fixture.componentRef.setInput('editions', editions);
    fixture.componentRef.setInput('caption', 'Editions at this circuit');
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const rows = () => Array.from(el.querySelectorAll('tbody tr'));
    return {
      fixture,
      el,
      rows,
      cell: (row: number, testId: string) =>
        rows()[row].querySelector(`[data-testid="${testId}"]`)?.textContent?.trim(),
      button: (label: string | RegExp) =>
        Array.from(el.querySelectorAll('button')).find((b) =>
          typeof label === 'string'
            ? b.textContent?.trim() === label
            : label.test(b.textContent ?? ''),
        ) ?? null,
    };
  }

  it('is a table described by the caption it is given', async () => {
    const { el } = await render([edition(2023)]);

    expect(el.querySelector('table caption')?.textContent?.trim()).toBe('Editions at this circuit');
  });

  it('has a header for each column, in the active language', async () => {
    const { el } = await render([edition(2023)]);

    const headers = Array.from(el.querySelectorAll('thead th')).map((th) => th.textContent?.trim());
    expect(headers).toEqual(['Year', 'Grand Prix', 'Winner', 'Team']);
  });

  it('lists the editions in the order given, with their winner and team', async () => {
    const { rows, cell } = await render([edition(2023, 14), edition(2022)]);

    expect(rows()).toHaveLength(2);
    expect(cell(0, 'year')).toBe('2023');
    expect(cell(0, 'name')).toBe('Grand Prix 2023');
    expect(cell(0, 'winner')).toBe('Winner 2023');
    expect(cell(0, 'team')).toBe('Team 2023');
    expect(cell(1, 'year')).toBe('2022');
  });

  it('links each year to the page of that edition', async () => {
    const { rows } = await render([edition(2023, 14)]);

    expect(rows()[0].querySelector('a')?.getAttribute('href')).toBe('/calendar/2023/14');
  });

  it('shows a dash when an edition has no winner', async () => {
    const { cell } = await render([edition(2022, 1, null)]);

    expect(cell(0, 'winner')).toBe('—');
    expect(cell(0, 'team')).toBe('—');
  });

  describe('a long list', () => {
    const LONG = seasons(2000, 14);

    it('shows the first ten, and offers the rest', async () => {
      const { rows, button } = await render(LONG);

      expect(rows()).toHaveLength(10);
      expect(button('Show 4 more editions')).not.toBeNull();
    });

    it('shows every edition when asked, and can go back', async () => {
      const { fixture, rows, button } = await render(LONG);

      button('Show 4 more editions')!.click();
      await fixture.whenStable();
      expect(rows()).toHaveLength(14);

      button('Show fewer')!.click();
      await fixture.whenStable();
      expect(rows()).toHaveLength(10);
    });

    it('starts collapsed again when it is given another list', async () => {
      const { fixture, rows, button } = await render(LONG);
      button('Show 4 more editions')!.click();
      await fixture.whenStable();
      expect(rows()).toHaveLength(14);

      fixture.componentRef.setInput('editions', seasons(1980, 14));
      await fixture.whenStable();

      expect(rows()).toHaveLength(10);
    });

    it('is written in the active language', async () => {
      const { fixture, button } = await render(LONG);

      await TestBed.inject(LanguageService).select('es');
      await fixture.whenStable();

      expect(button('Mostrar 4 ediciones más')).not.toBeNull();
    });
  });

  it('offers nothing to expand when ten editions or fewer exist', async () => {
    const { button } = await render(seasons(2010, 10));

    expect(button(/Show/)).toBeNull();
  });
});
