import { Team } from './driver-standing';

/** Who a driver is: the data that does not change from season to season. */
export interface DriverInfo {
  readonly id: string;
  readonly givenName: string;
  readonly familyName: string;
  /** Full name, as it is written in a heading. */
  readonly name: string;
  /** Permanent race number, when the driver has one. */
  readonly number: number | null;
  /** Three-letter code such as `VER`, when the driver has one. */
  readonly code: string | null;
  readonly nationality: string;
  /** Date of birth as `YYYY-MM-DD`, when it is known. */
  readonly dateOfBirth: string | null;
}

/** How a driver finished one season of the championship. */
export interface SeasonStanding {
  readonly season: number;
  /** `null` when the driver has no place in that championship, such as an excluded one. */
  readonly position: number | null;
  readonly points: number;
  readonly wins: number;
  /** Teams the driver raced for that season, in the order he drove for them. */
  readonly teams: readonly Team[];
}

/** The result of a driver in one race of his career. */
export interface CareerResult {
  readonly season: number;
  readonly round: number;
  readonly raceName: string;
  /** Date of the race, as `YYYY-MM-DD`. */
  readonly date: string;
  /** Starting position. `0` means the driver started from the pit lane. */
  readonly grid: number | null;
  readonly position: number | null;
  /** What the classification shows: `1`, `2`... or a letter such as `R` (retired) or `D`. */
  readonly positionText: string;
  readonly points: number;
  /** How the driver finished, as the data service words it. */
  readonly status: string;
  readonly team: Team | null;
}

export interface CareerStats {
  readonly starts: number;
  readonly wins: number;
  readonly podiums: number;
  readonly poles: number;
  readonly retirements: number;
}

const PODIUM = ['1', '2', '3'];

/**
 * Totals of a career, counted on what the classification shows: a driver who was disqualified
 * keeps a number in the data but not the place, so it is the classification that decides.
 */
export function careerStatsOf(results: readonly CareerResult[]): CareerStats {
  const count = (matches: (result: CareerResult) => boolean) => results.filter(matches).length;

  return {
    starts: results.length,
    wins: count(({ positionText }) => positionText === '1'),
    podiums: count(({ positionText }) => PODIUM.includes(positionText)),
    poles: count(({ grid }) => grid === 1),
    retirements: count(({ positionText }) => positionText === 'R'),
  };
}

/** Championships won: the seasons that ended in first place. */
export function titlesOf(seasons: readonly SeasonStanding[]): number {
  return seasons.filter(({ position }) => position === 1).length;
}

export function totalPointsOf(seasons: readonly SeasonStanding[]): number {
  return seasons.reduce((total, { points }) => total + points, 0);
}

/** The team the driver raced for last, in the most recent season on record. */
export function latestTeamOf(seasons: readonly SeasonStanding[]): Team | null {
  const latest = seasons.reduce<SeasonStanding | null>(
    (best, current) => (best === null || current.season > best.season ? current : best),
    null,
  );
  return latest?.teams.at(-1) ?? null;
}

const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * Full years since the birth, counted on the date in UTC. It is `null` when the date of birth is
 * missing, is not a calendar date or has not happened yet. Someone born on 29 February turns
 * the year on 1 March in a year that is not a leap year.
 */
export function ageOf(dateOfBirth: string | null, today: Date): number | null {
  const match = dateOfBirth ? ISO_DATE.exec(dateOfBirth) : null;
  if (!match) {
    return null;
  }

  const [year, month, day] = match.slice(1).map(Number);
  const hadBirthday =
    today.getUTCMonth() + 1 > month ||
    (today.getUTCMonth() + 1 === month && today.getUTCDate() >= day);
  const age = today.getUTCFullYear() - year - (hadBirthday ? 0 : 1);

  return age >= 0 ? age : null;
}

/** The seasons in which the driver raced, each once, the most recent first. */
export function seasonsRaced(results: readonly CareerResult[]): number[] {
  return [...new Set(results.map(({ season }) => season))].sort((a, b) => b - a);
}

/**
 * The results of one season in round order. When a car was shared in a race, both entries are
 * kept in the order given, as sorting is stable.
 */
export function racesOfSeason(results: readonly CareerResult[], season: number): CareerResult[] {
  return results.filter((result) => result.season === season).sort((a, b) => a.round - b.round);
}
