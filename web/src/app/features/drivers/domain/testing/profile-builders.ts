import { CareerResult, SeasonStanding } from '../driver-profile';
import { Team } from '../driver-standing';

export const team = (id: string, name: string): Team => ({ id, name });

/** A result in a race, by default a finish in the middle of the field. */
export function careerResult(overrides: Partial<CareerResult> = {}): CareerResult {
  return {
    season: 2024,
    round: 1,
    raceName: 'Test Grand Prix',
    date: '2024-03-02',
    grid: 8,
    position: 8,
    positionText: '8',
    points: 4,
    status: 'Finished',
    team: team('test_team', 'Test Team'),
    ...overrides,
  };
}

export function seasonStanding(overrides: Partial<SeasonStanding> = {}): SeasonStanding {
  return {
    season: 2024,
    position: 5,
    points: 100,
    wins: 0,
    teams: [team('test_team', 'Test Team')],
    ...overrides,
  };
}
