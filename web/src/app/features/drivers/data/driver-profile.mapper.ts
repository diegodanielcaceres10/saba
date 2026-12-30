import { ApiError } from '@core/api/jolpica/api-error';
import { CareerResult, DriverInfo, SeasonStanding, SprintPoints } from '../domain/driver-profile';
import {
  CareerRaceDto,
  CareerResultDto,
  DriverInfoDto,
  SeasonEntryDto,
  SeasonStandingListDto,
  SprintRaceDto,
} from './driver-profile.dto';
import { toDriverStanding } from './drivers.mapper';

const SEASON = /^\d{4}$/;
const ROUND = /^[1-9]\d*$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;
const WHOLE_NUMBER = /^\d+$/;

/** Whole numbers the service leaves out or writes as a letter read as "none". */
function toInteger(text: string | undefined): number | null {
  return text !== undefined && WHOLE_NUMBER.test(text) ? Number(text) : null;
}

/** Converts the data of a driver into a domain {@link DriverInfo}. */
export function toDriverInfo(dto: DriverInfoDto): DriverInfo {
  if (!dto?.driverId || !dto.givenName || !dto.familyName) {
    throw new ApiError('invalid-response');
  }

  return {
    id: dto.driverId,
    givenName: dto.givenName,
    familyName: dto.familyName,
    name: `${dto.givenName} ${dto.familyName}`,
    number: toInteger(dto.permanentNumber),
    code: dto.code || null,
    nationality: dto.nationality ?? '',
    dateOfBirth: dto.dateOfBirth && ISO_DATE.test(dto.dateOfBirth) ? dto.dateOfBirth : null,
  };
}

/** Converts the final standings of one season of a driver into a {@link SeasonStanding}. */
export function toSeasonStanding(list: SeasonStandingListDto): SeasonStanding {
  const entry = list.DriverStandings?.[0];
  if (!SEASON.test(list.season ?? '') || !entry) {
    throw new ApiError('invalid-response');
  }

  const { position, points, wins, teams } = toDriverStanding(entry);
  return { season: Number(list.season), position, points, wins, teams };
}

function toCareerResult(race: CareerRaceDto, dto: CareerResultDto): CareerResult {
  const points = Number(dto.points);
  if (!Number.isFinite(points)) {
    throw new ApiError('invalid-response');
  }

  const team = dto.Constructor;
  return {
    season: Number(race.season),
    round: Number(race.round),
    raceName: race.raceName,
    date: race.date,
    grid: toInteger(dto.grid),
    position: toInteger(dto.position),
    positionText: dto.positionText ?? '',
    points,
    status: dto.status ?? '',
    team: team?.constructorId && team.name ? { id: team.constructorId, name: team.name } : null,
  };
}

/** Converts a race of a driver into his results in it: one, or two if the car was shared. */
export function toCareerResults(race: CareerRaceDto): CareerResult[] {
  if (
    !SEASON.test(race.season ?? '') ||
    !ROUND.test(race.round ?? '') ||
    !race.raceName ||
    !ISO_DATE.test(race.date ?? '')
  ) {
    throw new ApiError('invalid-response');
  }

  return (race.Results ?? []).map((result) => toCareerResult(race, result));
}

/** Converts a sprint weekend of a driver into the points he scored in it. */
export function toSprintPoints(race: SprintRaceDto): SprintPoints[] {
  if (!SEASON.test(race.season ?? '') || !ROUND.test(race.round ?? '')) {
    throw new ApiError('invalid-response');
  }

  return (race.SprintResults ?? []).map((result) => {
    const points = Number(result.points);
    if (!Number.isFinite(points)) {
      throw new ApiError('invalid-response');
    }
    return { season: Number(race.season), round: Number(race.round), points };
  });
}

/** Reads the year of a season of the list of seasons in which a driver raced. */
export function toSeasonYear(dto: SeasonEntryDto): number {
  if (!SEASON.test(dto.season ?? '')) {
    throw new ApiError('invalid-response');
  }
  return Number(dto.season);
}
