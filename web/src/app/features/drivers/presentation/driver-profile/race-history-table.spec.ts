import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideAppTranslations } from '@core/i18n/testing/provide-app-translations';
import { CareerResult } from '../../domain/driver-profile';
import { careerResult, team } from '../../domain/testing/profile-builders';
import { RaceHistoryTable } from './race-history-table';

const WIN = careerResult({
  season: 2020,
  round: 3,
  raceName: 'Hungarian Grand Prix',
  date: '2020-07-19',
  grid: 1,
  position: 1,
  positionText: '1',
  points: 25,
  status: 'Finished',
  team: team('mercedes', 'Mercedes'),
});
const RETIREMENT = careerResult({
  season: 2020,
  round: 4,
  raceName: 'British Grand Prix',
  date: '2020-08-02',
  grid: 0,
  position: 15,
  positionText: 'R',
  points: 0,
  status: 'Engine',
});
const SHARED = careerResult({
  season: 2020,
  round: 5,
  points: 4.5,
  grid: null,
  positionText: '',
  status: '',
  team: null,
});

describe('RaceHistoryTable', () => {
  beforeEach(() => {
    TestBed.configureTestingModule({ providers: [provideAppTranslations(), provideRouter([])] });
  });

  async function render(races: readonly CareerResult[], locale = 'en') {
    const fixture = TestBed.createComponent(RaceHistoryTable);
    fixture.componentRef.setInput('races', races);
    fixture.componentRef.setInput('locale', locale);
    fixture.componentRef.setInput('caption', 'Races of 2020');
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

  it('is a table described by the caption it is given', async () => {
    const { el } = await render([WIN]);

    expect(el.querySelector('table caption')?.textContent?.trim()).toBe('Races of 2020');
  });

  it('has a header for each column, in the active language', async () => {
    const { el } = await render([WIN]);

    const headers = Array.from(el.querySelectorAll('thead th')).map((th) => th.textContent?.trim());
    expect(headers).toEqual([
      'Rd.',
      'Grand Prix',
      'Date',
      'Team',
      'Grid',
      'Pos.',
      'Points',
      'Status',
    ]);
  });

  it('has one row per result, in the order given', async () => {
    const { rows, cell } = await render([WIN, RETIREMENT]);

    expect(rows()).toHaveLength(2);
    expect([0, 1].map((i) => cell(i, 'round'))).toEqual(['3', '4']);
  });

  it('links the name of the Grand Prix to its page, where the results are', async () => {
    const { rows } = await render([WIN]);

    const link = rows()[0].querySelector('[data-testid="race"]');
    expect(link?.getAttribute('href')).toBe('/calendar/2020/3');
    expect(link?.textContent?.trim()).toBe('Hungarian Grand Prix');
  });

  it('writes the date in full, in the active language', async () => {
    const english = await render([WIN], 'en');
    expect(english.cell(0, 'date')).toBe('July 19, 2020');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideAppTranslations(), provideRouter([])] });
    const spanish = await render([WIN], 'es');
    expect(spanish.cell(0, 'date')).toBe('19 de julio de 2020');
  });

  it('shows the team of the driver in that race', async () => {
    const { cell } = await render([WIN]);

    expect(cell(0, 'team')).toBe('Mercedes');
  });

  describe('grid', () => {
    it('is the starting position', async () => {
      const { cell } = await render([WIN]);

      expect(cell(0, 'grid')).toBe('1');
    });

    it('says pit lane for a start from the pits', async () => {
      const { cell } = await render([RETIREMENT]);

      expect(cell(0, 'grid')).toBe('Pit lane');
    });
  });

  it('shows the classification as the data gives it, including letters', async () => {
    const { cell } = await render([WIN, RETIREMENT]);

    expect(cell(0, 'position')).toBe('1');
    expect(cell(1, 'position')).toBe('R');
  });

  it('shows how the driver finished exactly as the data gives it', async () => {
    const { cell } = await render([WIN, RETIREMENT]);

    expect(cell(0, 'status')).toBe('Finished');
    expect(cell(1, 'status')).toBe('Engine');
  });

  it('writes the points with the separator of the language', async () => {
    const english = await render([SHARED], 'en');
    expect(english.cell(0, 'points')).toBe('4.5');

    TestBed.resetTestingModule();
    TestBed.configureTestingModule({ providers: [provideAppTranslations(), provideRouter([])] });
    const spanish = await render([SHARED], 'es');
    expect(spanish.cell(0, 'points')).toBe('4,5');
  });

  it('shows a dash for what is not known', async () => {
    const { cell } = await render([SHARED]);

    expect(cell(0, 'team')).toBe('—');
    expect(cell(0, 'grid')).toBe('—');
    expect(cell(0, 'position')).toBe('—');
    expect(cell(0, 'status')).toBe('—');
  });

  it('has a row for each entry when a car was shared, even in the same race', async () => {
    const { rows } = await render([SHARED, SHARED]);

    expect(rows()).toHaveLength(2);
  });
});
