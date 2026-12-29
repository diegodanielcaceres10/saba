import { Injectable, inject } from '@angular/core';
import { Observable, map } from 'rxjs';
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
  SprintsResponseDto,
} from './driver-profile.dto';
import {
  toCareerResults,
  toDriverInfo,
  toSeasonStanding,
  toSprintPoints,
} from './driver-profile.mapper';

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

  getSeasons(driverId: string): Observable<readonly SeasonStanding[]> {
    const path = `drivers/${encodeURIComponent(driverId)}/driverstandings`;

    return fetchAllPages<SeasonStandingsResponseDto>(this.api, path).pipe(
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
