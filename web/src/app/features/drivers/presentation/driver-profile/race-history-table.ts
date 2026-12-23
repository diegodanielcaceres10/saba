import { Component, computed, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { formatFullDate } from '@shared/format/date-time';
import { formatNumber } from '@shared/format/number';
import { CareerResult } from '../../domain/driver-profile';

@Component({
  selector: 'app-race-history-table',
  imports: [RouterLink, TranslocoPipe],
  templateUrl: './race-history-table.html',
})
export class RaceHistoryTable {
  /** Results to list, in the order they should appear. */
  readonly races = input.required<readonly CareerResult[]>();
  /** Language used to write dates and numbers, e.g. `en`. */
  readonly locale = input.required<string>();
  /** Description of the table for assistive technology, e.g. "Races of 2020". */
  readonly caption = input.required<string>();

  protected readonly rows = computed(() =>
    this.races().map((race) => ({
      season: race.season,
      round: race.round,
      raceName: race.raceName,
      date: formatFullDate(race.date, this.locale()),
      team: race.team?.name ?? null,
      grid: race.grid,
      // What the classification shows, such as `1` or `R`, and how the driver finished as worded
      // by the data service. Both are kept as they come.
      position: race.positionText || null,
      points: formatNumber(race.points, this.locale()),
      status: race.status || null,
    })),
  );
}
