import { Component, computed, inject, input } from '@angular/core';
import { DomSanitizer } from '@angular/platform-browser';
import { openStreetMapEmbedUrl } from '../open-street-map';

/** An OpenStreetMap map embedded in the page, centered on a point. */
@Component({
  selector: 'app-open-street-map-embed',
  templateUrl: './open-street-map-embed.html',
})
export class OpenStreetMapEmbed {
  private readonly sanitizer = inject(DomSanitizer);

  readonly latitude = input.required<number>();
  readonly longitude = input.required<number>();
  /** Description of the map for assistive technology. */
  readonly title = input.required<string>();

  /**
   * Angular does not allow arbitrary addresses in an iframe. This one is safe to trust: it is
   * built here from two numbers, on a fixed OpenStreetMap address, and never from user text.
   */
  protected readonly url = computed(() =>
    this.sanitizer.bypassSecurityTrustResourceUrl(
      openStreetMapEmbedUrl(this.latitude(), this.longitude()),
    ),
  );
}
