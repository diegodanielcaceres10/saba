import { Component, computed, input } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { formatNumber } from '@shared/format/number';
import { SeasonStanding } from '../../domain/driver-profile';

@Component({
  selector: 'app-season-results-table',
  imports: [TranslocoPipe],
  templateUrl: './season-results-table.html',
})
export class SeasonResultsTable {
  /** Seasons to list, in the order they should appear. */
  readonly seasons = input.required<readonly SeasonStanding[]>();
  /** Language used to write numbers, e.g. `en`. */
  readonly locale = input.required<string>();

  protected readonly rows = computed(() =>
    this.seasons().map((standing) => ({
      season: standing.season,
      team: standing.teams.map((team) => team.name).join(', ') || null,
      position: standing.position,
      points: formatNumber(standing.points, this.locale()),
      wins: standing.wins,
    })),
  );
}
