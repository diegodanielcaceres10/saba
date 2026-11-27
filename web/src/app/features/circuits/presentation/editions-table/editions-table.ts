import { Component, computed, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { CircuitEdition } from '../../domain/circuit-edition';

/** How many editions are listed before the user asks for the rest. */
const INITIAL_COUNT = 10;

/** Table of the Grand Prix held at a circuit, each linked to the page of that edition. */
@Component({
  selector: 'app-editions-table',
  imports: [RouterLink, TranslocoPipe],
  templateUrl: './editions-table.html',
})
export class EditionsTable {
  /** Every edition to list, in the order they should appear. */
  readonly editions = input.required<readonly CircuitEdition[]>();
  /** Description of the table for assistive technology. */
  readonly caption = input.required<string>();

  /** A different list starts collapsed again. */
  protected readonly expanded = linkedSignal<readonly CircuitEdition[], boolean>({
    source: this.editions,
    computation: () => false,
  });

  protected readonly visible = computed(() =>
    this.expanded() ? this.editions() : this.editions().slice(0, INITIAL_COUNT),
  );
  protected readonly hiddenCount = computed(() => this.editions().length - this.visible().length);
  protected readonly canToggle = computed(() => this.editions().length > INITIAL_COUNT);

  protected toggle(): void {
    this.expanded.update((expanded) => !expanded);
  }
}
