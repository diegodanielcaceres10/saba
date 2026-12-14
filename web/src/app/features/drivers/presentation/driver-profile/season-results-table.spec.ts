import { TestBed } from '@angular/core/testing';
import { provideAppTranslations } from '@core/i18n/testing/provide-app-translations';
import { SeasonStanding } from '../../domain/driver-profile';
import { seasonStanding, team } from '../../domain/testing/profile-builders';
import { SeasonResultsTable } from './season-results-table';

const CHAMPION = seasonStanding({
  season: 2020,
  position: 1,
  points: 347,
  wins: 11,
  teams: [team('mercedes', 'Mercedes')],
});
const MOVED = seasonStanding({
  season: 2019,
  position: 12,
  points: 4.5,
  wins: 0,
  teams: [team('rb', 'RB F1 Team'), team('red_bull', 'Red Bull')],
});
const UNRANKED = seasonStanding({ season: 2007, position: null, points: 0, wins: 0, teams: [] });

describe('SeasonResultsTable', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideAppTranslations()] });
  });

  async function render(seasons: readonly SeasonStanding[], locale = 'en') {
    const fixture = TestBed.createComponent(SeasonResultsTable);
    fixture.componentRef.setInput('seasons', seasons);
    fixture.componentRef.setInput('locale', locale);
    await fixture.whenStable();
    const el = fixture.nativeElement as HTMLElement;
    const rows = () => Array.from(el.querySelectorAll('tbody tr'));
    return {
      fixture,
      el,
      rows,
      cell: (row: number, testId: string) =>
        rows()[row].querySelector(`[data-testid="${testId}"]`)?.textContent?.trim(),
    };
  }

  it('is a table described by a caption', async () => {
    const { el } = await render([CHAMPION]);

    expect(el.querySelector('table caption')?.textContent?.trim()).toBe('Results by season');
  });

  it('has a header for each column, in the active language', async () => {
    const { el } = await render([CHAMPION]);

    const headers = Array.from(el.querySelectorAll('thead th')).map((th) => th.textContent?.trim());
    expect(headers).toEqual(['Season', 'Team', 'Pos.', 'Points', 'Wins']);
  });

  it('has one row per season, in the order given', async () => {
    const { rows, cell } = await render([CHAMPION, MOVED, UNRANKED]);

    expect(rows()).toHaveLength(3);
    expect([0, 1, 2].map((i) => cell(i, 'season'))).toEqual(['2020', '2019', '2007']);
  });

  it('shows the position, the points and the wins of a season', async () => {
    const { cell } = await render([CHAMPION]);

    expect(cell(0, 'position')).toBe('1');
    expect(cell(0, 'points')).toBe('347');
    expect(cell(0, 'wins')).toBe('11');
  });

  it('shows every team of a season in which the driver changed teams, in order', async () => {
    const { cell } = await render([MOVED]);

    expect(cell(0, 'team')).toBe('RB F1 Team, Red Bull');
  });

  it('shows a dash when there is no team or no position', async () => {
    const { cell } = await render([UNRANKED]);

    expect(cell(0, 'team')).toBe('—');
    expect(cell(0, 'position')).toBe('—');
  });

  it('writes the points with the separator of the language', async () => {
    const english = await render([MOVED], 'en');
    expect(english.cell(0, 'points')).toBe('4.5');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideAppTranslations()] });
    const spanish = await render([MOVED], 'es');
    expect(spanish.cell(0, 'points')).toBe('4,5');
  });
});
