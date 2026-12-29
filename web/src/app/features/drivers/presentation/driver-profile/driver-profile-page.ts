import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from '@core/i18n/language.service';
import { Clock } from '@core/time/clock';
import { formatFullDate } from '@shared/format/date-time';
import { formatNumber } from '@shared/format/number';
import { ErrorNotice } from '@shared/ui/error-notice/error-notice';
import { SeasonSelect } from '@shared/ui/season-select/season-select';
import { ageOf } from '../../domain/driver-profile';
import { badgeOf } from '../../domain/driver-standing';
import { PointsChart } from './points-chart';
import { RaceHistoryTable } from './race-history-table';
import { SeasonResultsTable } from './season-results-table';
import { DriverProfileViewModel } from './driver-profile.view-model';

const NOT_KNOWN_YET = '—';

@Component({
  selector: 'app-driver-profile-page',
  imports: [
    RouterLink,
    ErrorNotice,
    PointsChart,
    RaceHistoryTable,
    SeasonResultsTable,
    SeasonSelect,
    TranslocoPipe,
  ],
  providers: [DriverProfileViewModel],
  templateUrl: './driver-profile-page.html',
})
export class DriverProfilePage {
  protected readonly viewModel = inject(DriverProfileViewModel);
  protected readonly locale = inject(LanguageService).current;
  private readonly clock = inject(Clock);

  protected readonly badge = computed(() => {
    const info = this.viewModel.info();
    return info ? badgeOf(info) : '';
  });

  protected readonly born = computed(() => {
    const dateOfBirth = this.viewModel.info()?.dateOfBirth;
    return dateOfBirth ? formatFullDate(dateOfBirth, this.locale()) : null;
  });

  protected readonly age = computed(() =>
    ageOf(this.viewModel.info()?.dateOfBirth ?? null, this.clock.now()),
  );

  /** The totals shown as cards. Each shows a dash until the data it comes from is known. */
  protected readonly stats = computed(() => {
    const locale = this.locale();
    const career = this.viewModel.stats();
    const show = (value: number | null | undefined) =>
      value === null || value === undefined ? NOT_KNOWN_YET : formatNumber(value, locale);

    return [
      { key: 'races', value: show(career?.starts) },
      { key: 'wins', value: show(career?.wins) },
      { key: 'podiums', value: show(career?.podiums) },
      { key: 'poles', value: show(career?.poles) },
      { key: 'retirements', value: show(career?.retirements) },
      { key: 'titles', value: show(this.viewModel.titles()) },
      { key: 'points', value: show(this.viewModel.totalPoints()) },
    ];
  });
}
