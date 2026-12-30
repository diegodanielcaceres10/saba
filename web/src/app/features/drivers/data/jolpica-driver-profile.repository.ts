import { Injectable, inject } from '@angular/core';
import { Observable, from, map, mergeMap, switchMap, timer, toArray } from 'rxjs';
import { ApiError } from '@core/api/jolpica/api-error';
import { JolpicaApi } from '@core/api/jolpica/jolpica-api';
import { fetchAllPages } from '@core/api/fetch-all-pages';
import { mapEntries } from '@core/api/map-entries';
import { CareerResult, DriverInfo, SeasonStanding, SprintPoints } from '../domain/driver-profile';
import { DriverProfileRepository } from '../domain/driver-profile.repository';
import {
  CareerResponseDto,
  DriverInfoResponseDto,
  SeasonStandingsResponseDto,
  SeasonsResponseDto,
  SprintsResponseDto,
} from './driver-profile.dto';
import {
  toCareerResults,
  toDriverInfo,
  toSeasonStanding,
  toSeasonYear,
  toSprintPoints,
} from './driver-profile.mapper';

/** Most seasons that Jolpica returns in a page. No driver has raced in that many. */
const SEASONS_PAGE_LIMIT = 100;

/**
 * Pause between the start of one request and the start of the next. The service allows 4 requests
 * per second, so this stays below it however long each one takes to answer.
 */
const REQUEST_SPACING_MS = 300;

@Injectable()
export class JolpicaDriverProfileRepository extends DriverProfileRepository {
  private readonly api = inject(JolpicaApi);

  getInfo(driverId: string): Observable<DriverInfo | null> {
    return this.api.get<DriverInfoResponseDto>(`drivers/${encodeURIComponent(driverId)}`).pipe(
      map((page) => {
        const drivers = page.DriverTable?.Drivers;
        if (!drivers) {
          throw new ApiError('invalid-response');
        }
        return drivers[0] ? mapEntries([drivers[0]], toDriverInfo, 'driver')[0] : null;
      }),
    );
  }

  /**
   * Jolpica does not answer the standings of a driver without a year, so they are asked for one
   * season at a time, for the seasons in which the driver raced.
   */
  getSeasons(driverId: string): Observable<readonly SeasonStanding[]> {
    const id = encodeURIComponent(driverId);

    return this.api
      .get<SeasonsResponseDto>(`drivers/${id}/seasons`, { limit: SEASONS_PAGE_LIMIT, offset: 0 })
      .pipe(
        map((page) => {
          const seasons = page.SeasonTable?.Seasons;
          if (!seasons) {
            throw new ApiError('invalid-response');
          }
          return mapEntries(seasons, toSeasonYear, 'season');
        }),
        switchMap((years) =>
          from(years).pipe(
            mergeMap((year, index) =>
              timer(index * REQUEST_SPACING_MS).pipe(
                switchMap(() =>
                  this.api.get<SeasonStandingsResponseDto>(`${year}/drivers/${id}/driverstandings`),
                ),
              ),
            ),
            toArray(),
          ),
        ),
        map((pages) =>
          pages
            .flatMap((page) => {
              const lists = page.StandingsTable?.StandingsLists;
              if (!lists) {
                throw new ApiError('invalid-response');
              }
              return mapEntries(lists, toSeasonStanding, 'season standing');
            })
            .sort((a, b) => a.season - b.season),
        ),
      );
  }

  getCareer(driverId: string): Observable<readonly CareerResult[]> {
    const path = `drivers/${encodeURIComponent(driverId)}/results`;

    // A long career does not fit in one page, so every page is read.
    return fetchAllPages<CareerResponseDto>(this.api, path).pipe(
      map((pages) =>
        pages
          .flatMap((page) => {
            const races = page.RaceTable?.Races;
            if (!races) {
              throw new ApiError('invalid-response');
            }
            return mapEntries(races, toCareerResults, 'career race').flat();
          })
          .sort((a, b) => a.season - b.season || a.round - b.round),
      ),
    );
  }

  getSprints(driverId: string): Observable<readonly SprintPoints[]> {
    const path = `drivers/${encodeURIComponent(driverId)}/sprint`;

    return fetchAllPages<SprintsResponseDto>(this.api, path).pipe(
      map((pages) =>
        pages
          .flatMap((page) => {
            const races = page.RaceTable?.Races;
            if (!races) {
              throw new ApiError('invalid-response');
            }
            return mapEntries(races, toSprintPoints, 'sprint').flat();
          })
          .sort((a, b) => a.season - b.season || a.round - b.round),
      ),
    );
  }
}
