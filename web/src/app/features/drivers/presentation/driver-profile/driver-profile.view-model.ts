import { Injectable, computed, inject, linkedSignal } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { ApiErrorKind } from '@core/api/jolpica/api-error';
import { parseEntityId } from '@core/api/entity-id';
import { LoadState, errorKindOf, loadStateOf } from '@core/api/load-state';
import {
  CareerStats,
  careerStatsOf,
  latestTeamOf,
  pointsEvolutionOf,
  racesOfSeason,
  seasonsRaced,
  titlesOf,
  totalPointsOf,
} from '../../domain/driver-profile';
import { DriverProfileRepository } from '../../domain/driver-profile.repository';

export type DriverProfileState = LoadState | 'not-found';

/** State of the Driver Profile page. Provide it with the page that shows it. */
@Injectable()
export class DriverProfileViewModel {
  private readonly repository = inject(DriverProfileRepository);
  private readonly route = inject(ActivatedRoute);

  private readonly params = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });

  private readonly id = computed(() => parseEntityId(this.params().get('id')));

  private readonly infoResource = rxResource({
    params: () => this.id() ?? undefined,
    stream: ({ params: id }) => this.repository.getInfo(id),
  });

  readonly info = computed(() => (this.infoResource.hasValue() ? this.infoResource.value() : null));

  readonly state = computed<DriverProfileState>(() => {
    if (!this.id()) {
      return 'not-found';
    }
    const state = loadStateOf(this.infoResource.status());
    return state === 'ready' && !this.info() ? 'not-found' : state;
  });

  readonly errorKind = computed<ApiErrorKind | null>(() => errorKindOf(this.infoResource.error()));

  /** What follows is asked for only once the driver is known to exist. */
  private readonly knownId = computed(() => this.info()?.id);

  private readonly seasonsResource = rxResource({
    params: () => this.knownId(),
    stream: ({ params: id }) => this.repository.getSeasons(id),
  });

  private readonly careerResource = rxResource({
    params: () => this.knownId(),
    stream: ({ params: id }) => this.repository.getCareer(id),
  });

  private readonly sprintsResource = rxResource({
    params: () => this.knownId(),
    stream: ({ params: id }) => this.repository.getSprints(id),
  });

  /** How the driver finished every season, the most recent first. */
  readonly seasons = computed(() =>
    this.seasonsResource.hasValue() ? [...this.seasonsResource.value()].reverse() : [],
  );

  readonly seasonsState = computed(() => loadStateOf(this.seasonsResource.status()));

  readonly seasonsErrorKind = computed<ApiErrorKind | null>(() =>
    errorKindOf(this.seasonsResource.error()),
  );

  private readonly loadedSeasons = computed(() =>
    this.seasonsResource.hasValue() ? this.seasonsResource.value() : null,
  );

  /** Championships won. `null` until the seasons are known. */
  readonly titles = computed(() => {
    const seasons = this.loadedSeasons();
    return seasons ? titlesOf(seasons) : null;
  });

  /** Points of the whole career. `null` until the seasons are known. */
  readonly totalPoints = computed(() => {
    const seasons = this.loadedSeasons();
    return seasons ? totalPointsOf(seasons) : null;
  });

  /** The team of the most recent season. `null` until the seasons are known. */
  readonly currentTeam = computed(() => {
    const seasons = this.loadedSeasons();
    return seasons ? latestTeamOf(seasons) : null;
  });

  readonly careerState = computed(() => loadStateOf(this.careerResource.status()));

  readonly careerErrorKind = computed<ApiErrorKind | null>(() =>
    errorKindOf(this.careerResource.error()),
  );

  /** Totals of the career, counted on every race. `null` until the career is known. */
  readonly stats = computed<CareerStats | null>(() =>
    this.careerResource.hasValue() ? careerStatsOf(this.careerResource.value()) : null,
  );

  private readonly loadedCareer = computed(() =>
    this.careerResource.hasValue() ? this.careerResource.value() : null,
  );

  /** The seasons in which the driver raced, the most recent first. */
  readonly raceSeasons = computed(() => {
    const career = this.loadedCareer();
    return career ? seasonsRaced(career) : [];
  });

  /** The season the user chose. Another driver starts with no choice. */
  private readonly chosenRaceSeason = linkedSignal<string | undefined, number | null>({
    source: this.knownId,
    computation: () => null,
  });

  /** The season whose races are shown: the one chosen, or else the most recent. */
  readonly selectedRaceSeason = computed(() => {
    const seasons = this.raceSeasons();
    const chosen = this.chosenRaceSeason();
    return chosen !== null && seasons.includes(chosen) ? chosen : (seasons[0] ?? null);
  });

  /** The races of the selected season, in round order. */
  readonly races = computed(() => {
    const career = this.loadedCareer();
    const season = this.selectedRaceSeason();
    return career && season !== null ? racesOfSeason(career, season) : [];
  });

  readonly sprintsState = computed(() => loadStateOf(this.sprintsResource.status()));

  readonly sprintsErrorKind = computed<ApiErrorKind | null>(() =>
    errorKindOf(this.sprintsResource.error()),
  );

  /** The points can only be drawn once both the races and the sprints are known. */
  readonly evolutionState = computed<LoadState>(() => {
    const states = [this.careerState(), this.sprintsState()];
    if (states.includes('error')) {
      return 'error';
    }
    return states.includes('loading') ? 'loading' : 'ready';
  });

  /** The points of the selected season, round by round. */
  readonly evolution = computed(() => {
    const career = this.loadedCareer();
    const season = this.selectedRaceSeason();
    return career && this.sprintsResource.hasValue() && season !== null
      ? pointsEvolutionOf(career, this.sprintsResource.value(), season)
      : [];
  });

  /** A season in which the driver did not race is ignored when read, so it cannot be shown. */
  selectRaceSeason(season: number): void {
    this.chosenRaceSeason.set(season);
  }

  retry(): void {
    this.infoResource.reload();
  }

  retrySeasons(): void {
    this.seasonsResource.reload();
  }

  retryCareer(): void {
    this.careerResource.reload();
  }

  retrySprints(): void {
    this.sprintsResource.reload();
  }
}
