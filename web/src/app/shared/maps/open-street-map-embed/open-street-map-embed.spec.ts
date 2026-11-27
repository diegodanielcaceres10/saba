import { TestBed } from '@angular/core/testing';
import { openStreetMapEmbedUrl } from '../open-street-map';
import { OpenStreetMapEmbed } from './open-street-map-embed';

describe('OpenStreetMapEmbed', () => {
  async function render(latitude = 45.6156, longitude = 9.28111, title = 'Map of Monza') {
    const fixture = TestBed.createComponent(OpenStreetMapEmbed);
    fixture.componentRef.setInput('latitude', latitude);
    fixture.componentRef.setInput('longitude', longitude);
    fixture.componentRef.setInput('title', title);
    await fixture.whenStable();
    const frame = () => (fixture.nativeElement as HTMLElement).querySelector('iframe')!;
    return { fixture, frame };
  }

  it('embeds the map of OpenStreetMap centered on the coordinates', async () => {
    const { frame } = await render();

    expect(frame().getAttribute('src')).toBe(openStreetMapEmbedUrl(45.6156, 9.28111));
  });

  it('describes the map for assistive technology', async () => {
    const { frame } = await render(45.6156, 9.28111, 'Map of Autodromo Nazionale di Monza');

    expect(frame().getAttribute('title')).toBe('Map of Autodromo Nazionale di Monza');
  });

  it('follows the coordinates when they change', async () => {
    const { fixture, frame } = await render();

    fixture.componentRef.setInput('latitude', -37.8497);
    fixture.componentRef.setInput('longitude', 144.968);
    await fixture.whenStable();

    expect(frame().getAttribute('src')).toBe(openStreetMapEmbedUrl(-37.8497, 144.968));
  });
});
