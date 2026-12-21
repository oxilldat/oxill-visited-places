import { Map as LibreMap, Marker, LngLatBounds } from 'maplibre-gl';
import type { Place } from '../core/place';
import { t } from '../i18n';
export class PlacesMap {
  private map: LibreMap | null = null;
  private markers = new Map<string, Marker>();
  private observer: ResizeObserver | null = null;
  private fitted = false;
  private places: Place[] = [];
  private selected = '';
  constructor(private el: HTMLElement, private onSelect: (place: Place) => void, private onError: () => void,
    private onContext?: (coordinates: [number, number], event: MouseEvent) => void) {}
  open(dark: boolean): void {
    try {
      this.map = new LibreMap({ container: this.el,
        style: dark ? 'https://tiles.openfreemap.org/styles/dark' : 'https://tiles.openfreemap.org/styles/positron',
        center: [37.62, 55.75], zoom: 3, attributionControl: { compact: true },
      });
      this.map.on('error', () => this.onError());
      this.map.on('load', () => this.fit());
      this.map.on('contextmenu', event => {
        event.preventDefault(); event.originalEvent.preventDefault();
        const point = event.lngLat.wrap();
        this.onContext?.([Number(point.lat.toFixed(6)), Number(point.lng.toFixed(6))], event.originalEvent);
      });
      this.observer = new ResizeObserver(() => this.map?.resize()); this.observer.observe(this.el);
      this.render(this.places, this.selected);
    } catch { this.onError(); }
  }
  render(places: Place[], selected: string): void {
    this.places = places; this.selected = selected;
    for (const marker of this.markers.values()) marker.remove(); this.markers.clear();
    if (!this.map) return;
    for (const place of places) {
      const el = createEl('button'); el.type = 'button';
      el.className = `oxvp-pin is-${place.status}${place.path === selected ? ' is-selected' : ''}`;
      el.setAttribute('aria-label', `${place.name} — ${place.status === 'visited' ? t('Посещено', 'Visited') : t('Хочу посетить', 'Want to visit')}`);
      el.title = place.name; el.textContent = place.status === 'visited' ? '✓' : '•';
      el.onclick = event => { event.stopPropagation(); this.onSelect(place); };
      const marker = new Marker({ element: el, anchor: 'bottom' }).setLngLat([place.longitude, place.latitude]).addTo(this.map);
      this.markers.set(place.path, marker);
    }
    if (!this.fitted && places.length) { this.fit(); this.fitted = true; }
  }
  focus(place: Place): void { this.map?.flyTo({ center: [place.longitude, place.latitude], zoom: Math.max(this.map.getZoom(), 12), duration: 450, essential: false }); }
  zoom(direction: 1 | -1): void {
    if (direction === 1) this.map?.zoomIn({ duration: 200 });
    else this.map?.zoomOut({ duration: 200 });
  }
  fit(): void {
    if (!this.map || !this.places.length) return;
    const bounds = new LngLatBounds();
    for (const place of this.places) bounds.extend([place.longitude, place.latitude]);
    this.map.fitBounds(bounds, { padding: 65, maxZoom: 14, duration: 0 });
  }
  destroy(): void {
    this.observer?.disconnect(); this.observer = null;
    for (const marker of this.markers.values()) marker.remove(); this.markers.clear();
    this.map?.remove(); this.map = null;
  }
}
