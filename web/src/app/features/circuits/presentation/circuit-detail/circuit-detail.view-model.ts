import { Injectable, computed, inject } from '@angular/core';
import { rxResource, toSignal } from '@angular/core/rxjs-interop';
import { ActivatedRoute } from '@angular/router';
import { ApiErrorKind } from '@core/api/jolpica/api-error';
import { parseEntityId } from '@core/api/entity-id';
import { LoadState, errorKindOf, loadStateOf } from '@core/api/load-state';
import { CircuitHistoryRepository } from '../../domain/circuit-history.repository';
import { CircuitsRepository } from '../../domain/circuits.repository';

export type CircuitDetailState = LoadState | 'not-found';

/** State of the Circuit Detail page. Provide it with the page that shows it. */
@Injectable()
export class CircuitDetailViewModel {
  private readonly circuits = inject(CircuitsRepository);
  private readonly history = inject(CircuitHistoryRepository);
  private readonly route = inject(ActivatedRoute);

  private readonly params = toSignal(this.route.paramMap, {
    initialValue: this.route.snapshot.paramMap,
  });

  private readonly id = computed(() => parseEntityId(this.params().get('id')));

  /**
   * The circuit is found in the catalog, which is the same whichever circuit is on show. So it
   * is loaded once, and only when the address can be a circuit at all.
   */
  private readonly catalogResource = rxResource({
    params: () => (this.id() ? true : undefined),
    stream: () => this.circuits.getCircuits(),
  });

  readonly circuit = computed(() => {
    const id = this.id();
    if (!id || !this.catalogResource.hasValue()) {
      return null;
    }
    return this.catalogResource.value().find((circuit) => circuit.id === id) ?? null;
  });

  readonly state = computed<CircuitDetailState>(() => {
    if (!this.id()) {
      return 'not-found';
    }
    const state = loadStateOf(this.catalogResource.status());
    return state === 'ready' && !this.circuit() ? 'not-found' : state;
  });

  readonly errorKind = computed<ApiErrorKind | null>(() =>
    errorKindOf(this.catalogResource.error()),
  );

  /** Asked for once the circuit is known to exist, and again if the page moves to another. */
  private readonly historyResource = rxResource({
    params: () => this.circuit()?.id,
    stream: ({ params: circuitId }) => this.history.getEditions(circuitId),
  });

  readonly historyState = computed(() => loadStateOf(this.historyResource.status()));

  readonly historyErrorKind = computed<ApiErrorKind | null>(() =>
    errorKindOf(this.historyResource.error()),
  );

  /** Every edition held at the circuit, the most recent first. */
  readonly editions = computed(() =>
    this.historyResource.hasValue() ? [...this.historyResource.value()].reverse() : [],
  );

  retry(): void {
    this.catalogResource.reload();
  }

  retryHistory(): void {
    this.historyResource.reload();
  }
}
