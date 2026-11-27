import { Injectable, computed, inject } from '@angular/core';
import { rxResource } from '@angular/core/rxjs-interop';
import { ApiErrorKind } from '@core/api/jolpica/api-error';
import { errorKindOf, loadStateOf } from '@core/api/load-state';
import { CircuitHistoryRepository } from '@features/circuits';
import { GrandPrixDetailViewModel } from './grand-prix-detail.view-model';

/**
 * Earlier editions of the Grand Prix on show, held at the same circuit. Provide it with the
 * page that shows them, next to the detail view-model.
 */
@Injectable()
export class GrandPrixHistoryViewModel {
  private readonly detail = inject(GrandPrixDetailViewModel);
  private readonly repository = inject(CircuitHistoryRepository);

  private readonly circuitId = computed(() => this.detail.grandPrix()?.circuit.id);

  /** The history belongs to the circuit, so moving to another edition does not ask again. */
  private readonly historyResource = rxResource({
    params: () => this.circuitId(),
    stream: ({ params: circuitId }) => this.repository.getEditions(circuitId),
  });

  readonly state = computed(() => loadStateOf(this.historyResource.status()));

  readonly errorKind = computed<ApiErrorKind | null>(() =>
    errorKindOf(this.historyResource.error()),
  );

  /** Editions of earlier seasons than the one on show, the most recent first. */
  readonly editions = computed(() => {
    const grandPrix = this.detail.grandPrix();
    if (!grandPrix || !this.historyResource.hasValue()) {
      return [];
    }
    return this.historyResource
      .value()
      .filter(({ season }) => season < grandPrix.season)
      .reverse();
  });

  retry(): void {
    this.historyResource.reload();
  }
}
