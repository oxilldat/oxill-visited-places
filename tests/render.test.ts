import { test } from 'node:test';
import assert from 'node:assert/strict';
import { PlacesMap } from '../src/ui/places-map';
import { PlacesLibrary } from '../src/ui/places-library';
import { Marker } from './maplibre-mock';
import type { Place } from '../src/core/place';
import type { App } from 'obsidian';

class Element {
  children: Element[] = [];
  parent?: Element;
  dataset: Record<string, string> = {};
  className = '';
  title = '';
  scrollTop = 0;
  onclick?: () => void;
  setAttribute(): void {}
  toggleClass(): void {}
  createEl(): Element { const el = new Element(); el.parent = this; this.children.push(el); return el; }
  createDiv(): Element { return this.createEl(); }
  createSpan(): Element { return this.createEl(); }
  empty(): void { this.children = []; }
  remove(): void { if (this.parent) this.parent.children = this.parent.children.filter(el => el !== this); }
  insertBefore(el: Element, before: Element | null): void { el.remove(); el.parent = this; const i = before ? this.children.indexOf(before) : -1; this.children.splice(i < 0 ? this.children.length : i, 0, el); }
}
const place = (path: string): Place => ({ path, name: path, address: '', description: '', latitude: 10, longitude: 20, status: 'wish', category: '', photos: [], localPhotos: [], sourceUrl: '', yandexId: '', personalNotes: '', visitedOn: '' });
test('selection reuses all markers and filtering removes only excluded markers', () => {
  const previous = globalThis.createEl;
  globalThis.createEl = (() => new Element()) as unknown as typeof createEl;
  try {
    Marker.created = 0; Marker.removed = 0;
    const map = new PlacesMap(new Element() as unknown as HTMLElement, () => {}, () => {});
    Reflect.set(map, 'map', {}); Reflect.set(map, 'fitted', true);
    const places = [place('a'), place('b')];
    map.render(places, ''); map.render(places, 'a');
    assert.equal(Marker.created, 2); assert.equal(Marker.removed, 0);
    map.render([places[0]!], 'a'); assert.equal(Marker.removed, 1);
  } finally { globalThis.createEl = previous; }
});
test('library selection preserves card nodes and updated callbacks use latest coordinates', () => {
  const host = new Element(); let selected: Place | undefined;
  const library = new PlacesLibrary({} as App, host as unknown as HTMLElement, value => { selected = value; });
  const original = place('a'); library.render([original], 1, '', false);
  const card = host.children[0]; const latest = { ...original, latitude: 30 };
  library.render([latest], 1, 'a', false);
  assert.equal(host.children[0], card); card?.onclick?.(); assert.equal(selected?.latitude, 30);
});
