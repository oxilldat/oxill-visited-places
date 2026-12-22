import { setIcon, type App } from 'obsidian';
import type { Place } from '../core/place';
import { t } from '../i18n';
import { placePhotos } from './place-photos';
export class PlacesLibrary {
  constructor(private app: App, readonly el: HTMLElement, private open: (place: Place) => void) {}
  render(places: Place[], total: number, selected: string, remote: boolean): void {
    const scroll = this.el.scrollTop; this.el.empty();
    if (!places.length) {
      const empty = this.el.createDiv('oxvp-library-empty'); setIcon(empty.createDiv(), 'map-pin');
      empty.createEl('h3', { text: total ? t('Ничего не найдено', 'No matches') : t('Добавьте первое место', 'Add your first place') });
      empty.createEl('p', { text: total ? t('Измените поиск или фильтр.', 'Change the search or filter.') : t('Нажмите «Добавить место» или укажите точку через ПКМ на карте.', 'Choose Add place or right-click a point on the map.') });
    }
    for (const place of places) {
      const card = this.el.createEl('button', { cls: `oxvp-library-card${selected === place.path ? ' is-selected' : ''}`, attr: { 'aria-label': place.name } });
      const cover = card.createDiv('oxvp-library-cover');
      setIcon(cover.createSpan('oxvp-library-placeholder'), 'map-pin');
      const photo = placePhotos(this.app, place, remote)[0];
      if (photo) {
        const image = cover.createEl('img', { attr: { src: photo.src, alt: '', loading: 'lazy', referrerpolicy: 'no-referrer' } });
        image.onerror = () => image.remove();
      }
      const body = card.createDiv('oxvp-library-copy');
      body.createSpan({ cls: `oxvp-library-status is-${place.status}`, text: place.status === 'visited' ? t('✓ Посещено', '✓ Visited') : t('Хочу посетить', 'Want to visit') });
      body.createEl('strong', { text: place.name });
      if (place.address) body.createSpan({ cls: 'oxvp-library-address', text: place.address });
      card.onclick = () => this.open(place);
    }
    this.el.scrollTop = scroll;
  }
}
