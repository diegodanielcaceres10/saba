import { Component, computed, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { TranslocoPipe } from '@jsverse/transloco';
import { LanguageService } from '@core/i18n/language.service';
import { flagOf } from '@shared/format/country-flag';
import { formatCoordinate } from '@shared/format/number';
import { openStreetMapUrl } from '@shared/maps/open-street-map';
import { OpenStreetMapEmbed } from '@shared/maps/open-street-map-embed/open-street-map-embed';
import { ErrorNotice } from '@shared/ui/error-notice/error-notice';
import { EditionsTable } from '../editions-table/editions-table';
import { CircuitDetailViewModel } from './circuit-detail.view-model';

@Component({
  selector: 'app-circuit-detail-page',
  imports: [RouterLink, ErrorNotice, EditionsTable, OpenStreetMapEmbed, TranslocoPipe],
  providers: [CircuitDetailViewModel],
  templateUrl: './circuit-detail-page.html',
})
export class CircuitDetailPage {
  protected readonly viewModel = inject(CircuitDetailViewModel);
  private readonly locale = inject(LanguageService).current;

  protected readonly flag = computed(() => flagOf(this.viewModel.circuit()?.country ?? ''));
  protected readonly place = computed(() => {
    const circuit = this.viewModel.circuit();
    return [circuit?.locality, circuit?.country].filter(Boolean).join(', ');
  });
  protected readonly coordinates = computed(() => {
    const circuit = this.viewModel.circuit();
    return circuit
      ? `${formatCoordinate(circuit.latitude, this.locale())}, ${formatCoordinate(circuit.longitude, this.locale())}`
      : '';
  });
  protected readonly mapUrl = computed(() => {
    const circuit = this.viewModel.circuit();
    return circuit ? openStreetMapUrl(circuit.latitude, circuit.longitude) : null;
  });
}
