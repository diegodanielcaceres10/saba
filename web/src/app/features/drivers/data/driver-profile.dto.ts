import { DriverStandingDto } from './drivers.dto';

/** Shape of the Jolpica data of one driver. Numbers arrive as strings. */

export interface DriverInfoDto {
  readonly driverId: string;
  readonly permanentNumber?: string;
  readonly code?: string;
  readonly givenName: string;
  readonly familyName: string;
  readonly dateOfBirth?: string;
  readonly nationality?: string;
}

export interface DriverInfoResponseDto {
  readonly DriverTable?: { readonly Drivers?: readonly DriverInfoDto[] };
}

export interface SeasonStandingListDto {
  readonly season: string;
  readonly DriverStandings?: readonly DriverStandingDto[];
}

export interface SeasonStandingsResponseDto {
  readonly StandingsTable?: { readonly StandingsLists?: readonly SeasonStandingListDto[] };
}

export interface CareerResultDto {
  readonly position?: string;
  readonly positionText?: string;
  readonly points: string;
  readonly grid?: string;
  readonly status?: string;
  readonly Constructor?: { readonly constructorId: string; readonly name: string };
}

export interface CareerRaceDto {
  readonly season: string;
  readonly round: string;
  readonly raceName: string;
  readonly date: string;
  /** More than one when a car was shared between drivers, as in the early seasons. */
  readonly Results?: readonly CareerResultDto[];
}

export interface CareerResponseDto {
  readonly RaceTable?: { readonly Races?: readonly CareerRaceDto[] };
}

export interface SprintRaceDto {
  readonly season: string;
  readonly round: string;
  readonly SprintResults?: readonly { readonly points: string }[];
}

export interface SprintsResponseDto {
  readonly RaceTable?: { readonly Races?: readonly SprintRaceDto[] };
}

export interface SeasonEntryDto {
  readonly season: string;
}

/** What `drivers/{id}/seasons` returns: the seasons in which the driver raced. */
export interface SeasonsResponseDto {
  readonly SeasonTable?: { readonly Seasons?: readonly SeasonEntryDto[] };
}
