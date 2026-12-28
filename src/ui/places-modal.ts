import { Component, Menu, Modal, Notice, setIcon, type TAbstractFile } from 'obsidian';
import type VisitedPlacesPlugin from '../main';
import { PlaceError, randomPlace, sameSource, matchesPlace, type Place, type PlaceDraft, type PlaceFilter } from '../core/place';
import { yandexLink } from '../core/yandex';
import { googleLink } from '../core/google';
import { linkProvider, type ImportProvider } from '../core/import-links';
import { formsApi, askBatch, askLink, askPlace } from '../integrations/forms';
import { importYandex } from '../integrations/yandex';
import { importGoogle } from '../integrations/google';
import { saveRemotePhoto } from '../integrations/photos';
import { errorText, t } from '../i18n';
import { PlacesMap } from './places-map';
import { ImportBanner, type ImportFailure } from './import-banner';
import { PlacesLibrary } from './places-library';
import { placePhotos } from './place-photos';
export class PlacesModal extends Modal {
  private lifecycle = new Component();
  private map: PlacesMap | null = null;
  private places: Place[] = [];
  private filter: PlaceFilter = 'all';
  private query = '';
  private selected = '';
  private photoIndex = 0;
  private closed = false;
  private busy = false;
  private revision = 0;
  private workspaceEl!: HTMLElement;
  private libraryEl!: HTMLElement;
  private library!: PlacesLibrary;
  private banner!: ImportBanner;
  private mode: 'map' | 'library' = 'map';
  private modes: HTMLButtonElement[] = [];
  private libraryScroll = 0;
  private focusFrame = 0;
  private travelTimer: number | undefined;
  private importReport: { saved: number; skipped: number; failures: ImportFailure[]; cancelled: boolean } | null = null;
  private detailEl!: HTMLElement;
  private noticeEl!: HTMLElement;
  private countEl!: HTMLElement;
  private mapEl!: HTMLElement;
  private addButton!: HTMLButtonElement;
  private initialCardChosen = false;
  private filters: HTMLButtonElement[] = [];
  private searchInput!: HTMLInputElement;
  constructor(private plugin: VisitedPlacesPlugin) { super(plugin.app); }
  onOpen(): void {
    try { formsApi(this.app); } catch { new Notice(errorText(new PlaceError('formsError'))); this.close(); return; }
    this.closed = false; this.plugin.store.invalidate(); this.lifecycle.load(); this.modalEl.addClass('oxvp-modal');
    this.setTitle(t('Мои места', 'My places')); this.contentEl.addClass('oxvp-root');
    const toolbar = this.contentEl.createDiv('oxvp-toolbar');
    const search = toolbar.createEl('input', { type: 'search', placeholder: t('Найти среди моих мест', 'Search my places') });
    this.searchInput = search;
    search.setAttribute('aria-label', t('Найти среди моих мест', 'Search my places'));
    search.oninput = () => { this.query = search.value; this.render(); };
    const modes = toolbar.createDiv('oxvp-filters oxvp-modes'); modes.setAttribute('role', 'group'); modes.setAttribute('aria-label', t('Режим просмотра', 'View mode'));
    for (const [mode, label, icon] of [['map', t('Карта', 'Map'), 'map'], ['library', t('Места', 'Places'), 'layout-grid']] as const) {
      const button = modes.createEl('button', { attr: { 'aria-label': label } }); button.dataset.mode = mode;
      setIcon(button.createSpan(), icon); button.createSpan({ text: label }); button.onclick = () => this.setMode(mode); this.modes.push(button);
    }
    const filterEl = toolbar.createDiv('oxvp-filters');
    for (const [value, label] of [['all', t('Все', 'All')], ['wish', t('Хочу посетить', 'Want to visit')], ['visited', t('Посещено', 'Visited')]] as const) {
      const button = filterEl.createEl('button', { text: label }); button.dataset.filter = value;
      button.onclick = () => { this.filter = value; this.render(); }; this.filters.push(button);
    }
    this.addButton = toolbar.createEl('button', { text: t('Добавить место', 'Add place'), cls: 'mod-cta' });
    this.addButton.onclick = event => this.showAddMenu(event);
    this.noticeEl = this.contentEl.createDiv('oxvp-notice'); this.banner = new ImportBanner(this.noticeEl, link => this.retryImport(link));
    const stage = this.contentEl.createDiv('oxvp-stage');
    const workspace = stage.createDiv('oxvp-workspace oxvp-view'); this.workspaceEl = workspace;
    this.libraryEl = stage.createDiv('oxvp-library oxvp-view'); this.libraryEl.hidden = true;
    this.libraryEl.setAttribute('aria-label', t('Библиотека мест', 'Places library'));
    this.library = new PlacesLibrary(this.app, this.libraryEl, place => { this.selected = place.path; this.photoIndex = 0; this.setMode('map', place); });
    const mapWrap = workspace.createDiv('oxvp-map-wrap');
    this.mapEl = mapWrap.createDiv('oxvp-map'); this.mapEl.setAttribute('aria-label', t('Карта сохранённых мест', 'Map of saved places'));
    const fit = mapWrap.createEl('button', { cls: 'oxvp-fit', text: t('Все места на карте', 'Fit all places') }); fit.onclick = () => this.map?.fit();
    const zoom = mapWrap.createDiv('oxvp-zoom-controls');
    zoom.setAttribute('role', 'group'); zoom.setAttribute('aria-label', t('Масштаб карты', 'Map zoom'));
    for (const [direction, icon, label] of [[1, 'plus', t('Приблизить', 'Zoom in')], [-1, 'minus', t('Отдалить', 'Zoom out')]] as const) {
      const button = zoom.createEl('button', { type: 'button', cls: 'oxvp-zoom-button', attr: { 'aria-label': label, title: label } });
      setIcon(button, icon);
      button.onclick = event => { event.stopPropagation(); this.map?.zoom(direction); };
    }
    const mapMessage = mapWrap.createDiv('oxvp-map-message');
    this.map = new PlacesMap(this.mapEl, place => this.select(place), () => {
      if (this.closed) return;
      mapMessage.setText(t('Подложка недоступна. Откройте режим «Места»; записи сохранены.', 'Map background unavailable. Open Places mode; your notes are saved.'));
    }, (coordinates, event) => this.showMapMenu(coordinates, event), () => this.plugin.settings.markers);
    this.detailEl = workspace.createEl('aside', { cls: 'oxvp-detail' }); this.detailEl.setAttribute('aria-label', t('Карточка места', 'Place details'));
    const footer = this.contentEl.createDiv('oxvp-footer'); this.countEl = footer.createSpan();

    this.lifecycle.registerEvent(this.app.vault.on('modify', file => { if (this.plugin.store.invalidate(file.path)) this.scheduleRefresh(); }));
    this.lifecycle.registerEvent(this.app.vault.on('create', file => { if (this.plugin.store.invalidate(file.path)) this.scheduleRefresh(); }));
    this.lifecycle.registerEvent(this.app.vault.on('delete', file => { if (this.plugin.store.invalidate(file.path)) this.scheduleRefresh(); }));
    this.lifecycle.registerEvent(this.app.vault.on('rename', (file: TAbstractFile, oldPath: string) => { if (this.plugin.store.invalidate(file.path, oldPath)) this.scheduleRefresh(); }));
    this.map.open(this.app.isDarkMode());
    this.lifecycle.registerEvent(this.app.workspace.on('css-change', () => {
      this.map?.destroy(); this.map = new PlacesMap(this.mapEl, place => this.select(place), () => {
        mapMessage.setText(t('Подложка недоступна. Места доступны в библиотеке.', 'Map background unavailable. Places are available in the library.'));
      }, (coordinates, event) => this.showMapMenu(coordinates, event), () => this.plugin.settings.markers); this.map.open(this.app.isDarkMode()); this.render();
    }));
    void this.refresh();
  }
  private refreshTimer: number | undefined;
  private scheduleRefresh(): void {
    if (this.refreshTimer) window.clearTimeout(this.refreshTimer);
    this.refreshTimer = window.setTimeout(() => { this.refreshTimer = undefined; void this.refresh(); }, 180);
  }
  async refresh(): Promise<void> {
    const revision = ++this.revision;
    try {
      const result = await this.plugin.store.list(() => !this.closed && revision === this.revision);
      if (this.closed || revision !== this.revision) return;
      this.places = result.places;
      if (!this.initialCardChosen) { this.initialCardChosen = true; this.selected = randomPlace(this.places); this.photoIndex = 0; }
      if (result.invalid) this.banner.message(t(`Не удалось прочитать заметки: ${result.invalid}. Проверьте YAML и координаты.`, `Could not read ${result.invalid} notes. Check YAML and coordinates.`));
      this.render();
    } catch (error) { if (!this.closed) this.banner.message(errorText(error), 'error'); }
  }
  private render(): void {
    if (this.closed) return;
    const visible = this.places.filter(place => matchesPlace(place, this.filter, this.query));
    if (!visible.some(p => p.path === this.selected)) this.selected = '';
    for (const button of this.filters) button.setAttribute('aria-pressed', String(button.dataset.filter === this.filter));
    this.countEl.setText(t(`Мест: ${visible.length} из ${this.places.length}`, `Places: ${visible.length} of ${this.places.length}`));
    if (this.mode === 'map') this.map?.render(visible, this.selected);
    if (this.mode === 'library') this.library.render(visible, this.places.length, this.selected, this.plugin.settings.remotePhotos);
    for (const button of this.modes) button.setAttribute('aria-pressed', String(button.dataset.mode === this.mode));
    this.renderDetail();
  }
  private setMode(mode: 'map' | 'library', place?: Place): void {
    if (this.closed) return;
    const fromLibrary = this.mode === 'library';
    if (this.travelTimer !== undefined) { window.clearTimeout(this.travelTimer); this.travelTimer = undefined; }
    if (this.mode === 'library') this.libraryScroll = this.libraryEl.scrollTop;
    if (this.focusFrame) { this.mapEl.ownerDocument.defaultView?.cancelAnimationFrame(this.focusFrame); this.focusFrame = 0; }
    const hadLibraryFocus = this.libraryEl.contains(this.mapEl.ownerDocument.activeElement);
    this.mode = mode; this.workspaceEl.hidden = mode !== 'map'; this.libraryEl.hidden = mode !== 'library';
    this.render();
    if (mode === 'library') this.libraryEl.scrollTop = this.libraryScroll;
    else {
      this.focusFrame = this.mapEl.ownerDocument.defaultView?.requestAnimationFrame(() => {
        this.focusFrame = 0; if (this.closed) return; this.map?.reveal();
        const reduced = this.mapEl.ownerDocument.defaultView?.matchMedia('(prefers-reduced-motion: reduce)').matches;
        if (place && fromLibrary && !reduced) this.travelTimer = window.setTimeout(() => { this.travelTimer = undefined; if (!this.closed && this.mode === 'map') this.map?.focus(place); }, 500);
        else if (place) this.map?.focus(place);
      }) ?? 0;
      if (hadLibraryFocus) this.modes.find(button => button.dataset.mode === 'map')?.focus();
    }
  }
  private select(place: Place): void { this.selected = place.path; this.photoIndex = 0; this.render(); }
  private renderDetail(): void {
    this.detailEl.empty();
    const place = this.places.find(p => p.path === this.selected);
    if (!place) {
      const empty = this.detailEl.createDiv('oxvp-detail-empty'); const icon = empty.createDiv('oxvp-empty-icon'); setIcon(icon, 'map-pin');
      empty.createEl('h3', { text: this.places.length ? t('Выберите место', 'Choose a place') : t('Добавьте первое место', 'Add your first place') });
      empty.createEl('p', { text: this.places.length ? t('Нажмите на маркер или выберите карточку в режиме «Места».', 'Click a marker or choose a card in Places mode.') : t('Импортируйте ссылку Яндекс Карт или Google Maps через «Добавить место». Чтобы указать место вручную, нажмите правой кнопкой на карту и выберите «Добавить место здесь».', 'Import a Yandex Maps or Google Maps link with Add place. To add a place manually, right-click the map and choose Add place here.') }); return;
    }
    const photos = placePhotos(this.app, place, this.plugin.settings.remotePhotos);
    if (photos.length) {
      this.photoIndex %= photos.length; const currentPhoto = photos[this.photoIndex]!;
      const gallery = this.detailEl.createDiv('oxvp-gallery');
      const style = this.plugin.settings.markers[place.status];
      const statusLabel = place.status === 'visited' ? t('Изменить статус на «Хочу посетить»', 'Change status to Want to visit') : t('Отметить как посещённое', 'Mark as visited');
      const statusButton = gallery.createEl('button', { cls: `oxvp-status-toggle oxvp-color-${style.color} oxvp-ink-${style.ink}`, attr: { title: statusLabel, 'aria-label': statusLabel, 'aria-pressed': String(place.status === 'visited') } });
      setIcon(statusButton, style.icon); statusButton.disabled = this.busy;
      statusButton.onclick = () => { void this.run(async () => {
        statusButton.disabled = true;
        await this.plugin.store.toggleStatus(place.path); await this.refresh();
      }).then(() => { if (!this.closed) this.detailEl.querySelector<HTMLButtonElement>('.oxvp-status-toggle')?.focus(); }); };
      const img = gallery.createEl('img', { attr: { src: currentPhoto.src, alt: place.name, referrerpolicy: 'no-referrer' } });
      img.onerror = () => { img.remove(); gallery.createDiv({ cls: 'oxvp-photo-error', text: t('Фото недоступно', 'Photo unavailable') }); };
      const nav = gallery.createDiv('oxvp-photo-nav');
      if (photos.length > 1) {
        const prev = nav.createEl('button', { attr: { 'aria-label': t('Предыдущее фото', 'Previous photo') } }); setIcon(prev, 'chevron-left');
        nav.createSpan({ text: `${this.photoIndex + 1} / ${photos.length}` });
        const next = nav.createEl('button', { attr: { 'aria-label': t('Следующее фото', 'Next photo') } }); setIcon(next, 'chevron-right');
        prev.onclick = () => { this.photoIndex = (this.photoIndex + photos.length - 1) % photos.length; this.renderDetail(); };
        next.onclick = () => { this.photoIndex = (this.photoIndex + 1) % photos.length; this.renderDetail(); };
      }
      gallery.createSpan({ cls: 'oxvp-photo-source', text: currentPhoto.local ? t('Фото в хранилище', 'Photo in vault') : place.provider === 'google' ? 'Google Maps' : t('Яндекс Карты', 'Yandex Maps') });
      if (!currentPhoto.local) {
        const label = t('Сохранить это фото', 'Save this photo');
        const save = nav.createEl('button', { cls: 'oxvp-save-photo', attr: { 'aria-label': label, title: label } }); setIcon(save, 'download'); nav.prepend(save); save.disabled = this.busy;
        save.onclick = () => { void this.run(async () => {
          const path = await saveRemotePhoto(this.app, place, currentPhoto.path, this.plugin.settings.photoFolder);
          await this.plugin.store.attachPhoto(place.path, path); this.photoIndex = 0; await this.refresh();
          new Notice(t('Фото сохранено в хранилище', 'Photo saved to vault'));
        }); };
      }
    }
    const copy = this.detailEl.createDiv('oxvp-detail-copy');
    const heading = copy.createDiv('oxvp-detail-heading'); heading.createEl('h2', { text: place.name });
    const close = heading.createEl('button', { attr: { 'aria-label': t('Закрыть карточку', 'Close details') } }); setIcon(close, 'x'); close.onclick = () => { this.selected = ''; this.render(); };
    copy.createSpan({ cls: `oxvp-status is-${place.status}`, text: place.status === 'visited' ? t('✓ Посещено', '✓ Visited') : t('Хочу посетить', 'Want to visit') });
    if (place.category) copy.createSpan({ cls: 'oxvp-category', text: place.category });
    if (place.address) copy.createEl('p', { cls: 'oxvp-address', text: place.address });
    if (place.description) copy.createEl('p', { cls: 'oxvp-description', text: place.description });
    if (place.visitedOn) copy.createEl('p', { cls: 'oxvp-address', text: `${t('Дата посещения', 'Visited on')}: ${place.visitedOn}` });
    if (place.personalNotes.trim()) { copy.createEl('h3', { text: t('Мои записи', 'My notes') }); copy.createEl('p', { cls: 'oxvp-description', text: place.personalNotes.trim() }); }
    const actions = copy.createDiv('oxvp-detail-actions');
    const edit = actions.createEl('button', { text: t('Изменить', 'Edit') }); edit.disabled = this.busy;
    edit.onclick = () => { void this.run(async () => {
      const original = await this.plugin.store.read(place.path); const draft = await askPlace(this.app, original, true, this.plugin.settings.photoFolder, this.plugin.settings.formBindings);
      if (draft && !this.closed) { await this.plugin.store.update(original, draft); await this.refresh(); }
    }); };
    const note = actions.createEl('button', { text: t('Открыть заметку', 'Open note') });
    note.onclick = () => { void this.app.workspace.openLinkText(place.path, '', true).then(() => {
      if (this.plugin.settings.closeOnOpenNote) this.close();
    }).catch(error => { if (!this.closed) this.banner.message(errorText(error)); }); };
    if (place.sourceUrl) {
      try { const google = place.provider === 'google'; const href = google ? googleLink(place.sourceUrl) : yandexLink(place.sourceUrl).url;
        copy.createEl('a', { text: google ? t('Открыть в Google Maps ↗', 'Open in Google Maps ↗') : t('Открыть в Яндекс Картах ↗', 'Open in Yandex Maps ↗'), href, attr: { target: '_blank', rel: 'noopener noreferrer' } }); } catch { /* Don't render malformed external URLs. */ }
    }
    copy.createEl('p', { cls: 'oxvp-coordinates', text: `${place.latitude.toFixed(6)}, ${place.longitude.toFixed(6)}` });
  }
  private async run(action: () => Promise<void>): Promise<void> {
    if (this.busy || this.closed) return;
    try { formsApi(this.app); } catch { new Notice(errorText(new PlaceError('formsError'))); this.close(); return; }
    this.busy = true; this.addButton.disabled = true; this.contentEl.setAttribute('aria-busy', 'true');
    this.banner.clear();
    try { await action(); } catch (error) { if (!this.closed) this.banner.message(errorText(error)); }
    finally { this.busy = false; if (!this.closed) { this.addButton.disabled = false; this.contentEl.setAttribute('aria-busy', 'false'); this.renderDetail(); } }
  }
  private showAddMenu(event: MouseEvent): void {
    if (this.busy) return;
    const menu = new Menu();
    menu.addItem(item => item.setTitle(t('Яндекс Карты', 'Yandex Maps')).setIcon('map-pin').onClick(() => { void this.add('yandex'); }));
    menu.addItem(item => item.setTitle('Google Maps').setIcon('map-pinned').onClick(() => { void this.add('google'); }));
    menu.addItem(item => item.setTitle(t('Несколько ссылок', 'Multiple links')).setIcon('list-plus').onClick(() => { void this.add('batch'); }));
    menu.showAtMouseEvent(event);
  }
  private showMapMenu(coordinates: [number, number], event: MouseEvent): void {
    if (this.busy) return;
    const menu = new Menu(); menu.addItem(item => item.setTitle(t('Добавить место здесь', 'Add place here')).setIcon('map-pin-plus').onClick(() => { void this.add('manual', coordinates); })); menu.showAtMouseEvent(event);
  }
  private async add(mode: ImportProvider | 'batch' | 'manual', coordinates?: [number, number]): Promise<void> {
    await this.run(async () => {
      formsApi(this.app); this.importReport = null;
      if (mode === 'manual') {
        if (!coordinates) return;
        const draft: PlaceDraft = { provider: 'manual', name: '', address: '', description: '', latitude: coordinates[0], longitude: coordinates[1], sourceUrl: '', yandexId: '', photos: [], status: 'wish', category: '', visitedOn: '', personalNotes: '' };
        await this.confirmAndSave(draft); return;
      }
      const links = mode === 'batch' ? await askBatch(this.app, this.plugin.settings.formBindings) : [await askLink(this.app, mode, this.plugin.settings.formBindings)];
      if (!links || this.closed) return;
      let saved = 0, skipped = 0, cancelled = false; const failures: ImportFailure[] = [];
      for (let index = 0; index < links.length && !this.closed; index++) {
        const link = links[index]; if (link === null || link === undefined) break;
        try {
          const provider = linkProvider(link);
          if (mode !== 'batch' && provider !== mode) throw new PlaceError(mode === 'google' ? 'googleLinkError' : 'linkError');
          this.banner.message(t(`Загрузка места ${index + 1} из ${links.length}…`, `Loading place ${index + 1} of ${links.length}…`), 'info', true);
          const draft = provider === 'google' ? await importGoogle(link) : await importYandex(link);
          if (this.closed) break;
          const duplicate = this.places.find(place => sameSource(place, draft));
          if (duplicate) { skipped++; if (mode !== 'batch') { this.select(duplicate); this.setMode('map', duplicate); throw new PlaceError('duplicateError'); } continue; }
          if (!draft.address || !draft.description) this.banner.message(t('Часть сведений недоступна на сайте — дополните их в форме.', 'Some details are unavailable on the website — fill them in the form.'));
          else this.banner.clear();
          if (!await this.confirmAndSave(draft)) { cancelled = true; break; }
          saved++;
        } catch (error) { if (mode !== 'batch') throw error; failures.push({ index: index + 1, link, message: errorText(error) }); }
      }
      if (mode === 'batch' && !this.closed) { this.importReport = { saved, skipped, failures, cancelled }; this.banner.result(saved, skipped, failures, cancelled); }
      else if (!this.closed) this.banner.clear();
    });
  }
  private retryImport(link: string): void {
    void this.run(async () => {
      const report = this.importReport ?? { saved: 0, skipped: 0, failures: [{ link, index: 1, message: '' }], cancelled: false };
      this.banner.message(t('Повторная загрузка места…', 'Retrying place import…'), 'info', true);
      try {
        const draft = linkProvider(link) === 'google' ? await importGoogle(link) : await importYandex(link);
        if (this.closed) return;
        const duplicate = this.places.find(place => sameSource(place, draft));
        if (duplicate) { report.skipped++; this.select(duplicate); this.setMode('map', duplicate); }
        else if (await this.confirmAndSave(draft)) report.saved++;
        else { if (!this.closed) this.banner.result(report.saved, report.skipped, report.failures, report.cancelled); return; }
        report.failures = report.failures.filter(failure => failure.link !== link);
      } catch (error) { report.failures = report.failures.map(failure => failure.link === link ? { ...failure, message: errorText(error) } : failure); }
      if (!this.closed) { this.importReport = report; this.banner.result(report.saved, report.skipped, report.failures, report.cancelled); }
    });
  }
  private async confirmAndSave(draft: PlaceDraft): Promise<boolean> {
    const confirmed = await askPlace(this.app, draft, false, this.plugin.settings.photoFolder, this.plugin.settings.formBindings); if (!confirmed || this.closed) return false;
    const saved = await this.plugin.store.create(confirmed); if (this.closed) return false;
    this.initialCardChosen = true; this.selected = saved.path; this.photoIndex = 0; this.query = ''; this.searchInput.value = ''; this.filter = 'all';
    await this.refresh(); this.setMode('map', saved); new Notice(t('Место сохранено в заметку', 'Place saved as a note')); return true;
  }
  onClose(): void {
    this.closed = true; this.revision++; this.plugin.store.invalidate();
    if (this.refreshTimer) window.clearTimeout(this.refreshTimer);
    if (this.focusFrame) this.mapEl.ownerDocument.defaultView?.cancelAnimationFrame(this.focusFrame);
    if (this.travelTimer !== undefined) window.clearTimeout(this.travelTimer);
    this.lifecycle.unload(); this.map?.destroy(); this.map = null; this.contentEl.empty(); this.plugin.modal = null;
  }
}
