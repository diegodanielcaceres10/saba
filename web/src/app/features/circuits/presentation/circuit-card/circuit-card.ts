import { Component, computed, input, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { flagOf } from '@shared/format/country-flag';
import { openStreetMapUrl } from '@shared/maps/open-street-map';
import { OpenStreetMapEmbed } from '@shared/maps/open-street-map-embed/open-street-map-embed';
import { Circuit } from '../../domain/circuit';

@Component({
  selector: 'app-circuit-card',
  imports: [RouterLink, TranslocoPipe, OpenStreetMapEmbed],
  templateUrl: './circuit-card.html',
})
export class CircuitCard {
  readonly circuit = input.required<Circuit>();

  /** The map is only loaded on request, so a long catalog does not open dozens of maps. */
  protected readonly mapOpen = signal(false);

  protected readonly flag = computed(() => flagOf(this.circuit().country));
  protected readonly place = computed(() =>
    [this.circuit().locality, this.circuit().country].filter(Boolean).join(', '),
  );
  protected readonly siteUrl = computed(() =>
    openStreetMapUrl(this.circuit().latitude, this.circuit().longitude),
  );

  protected toggleMap(): void {
    this.mapOpen.update((open) => !open);
  }
}
