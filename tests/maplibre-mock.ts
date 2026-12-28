export class Map {}
export class Marker {
  static created = 0;
  static removed = 0;
  private point = { lng: 0, lat: 0 };
  constructor(private options: { element: HTMLElement }) { Marker.created++; }
  getElement(): HTMLElement { return this.options.element; }
  getLngLat(): { lng: number; lat: number } { return this.point; }
  setLngLat(point: [number, number]): this { this.point = { lng: point[0], lat: point[1] }; return this; }
  addTo(): this { return this; }
  remove(): void { Marker.removed++; }
}
export class LngLatBounds { extend(): this { return this; } }
