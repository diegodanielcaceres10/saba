import { Component, inject } from '@angular/core';
import { TranslocoPipe } from '@jsverse/transloco';
import { EditionsTable } from '@features/circuits';
import { ErrorNotice } from '@shared/ui/error-notice/error-notice';
import { GrandPrixHistoryViewModel } from './grand-prix-history.view-model';

/** Earlier editions of the Grand Prix on show. Needs a {@link GrandPrixHistoryViewModel}. */
@Component({
  selector: 'app-grand-prix-history',
  imports: [EditionsTable, ErrorNotice, TranslocoPipe],
  templateUrl: './grand-prix-history.html',
})
export class GrandPrixHistory {
  protected readonly viewModel = inject(GrandPrixHistoryViewModel);
}
