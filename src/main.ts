import { Plugin } from 'obsidian';
import 'maplibre-gl/dist/maplibre-gl.css';
import '../styles.source.css';
import { PlaceStore } from './place-store';
import { normalizeSettings, PlacesSettingsTab, type Settings } from './settings';
import { PlacesModal } from './ui/places-modal';
import { setLanguage, t } from './i18n';
export default class VisitedPlacesPlugin extends Plugin {
  settings: Settings = normalizeSettings(null);
  store!: PlaceStore;
  modal: PlacesModal | null = null;
  async onload(): Promise<void> {
    this.settings = normalizeSettings(await this.loadData());
    setLanguage(this.settings.language);
    this.store = new PlaceStore(this.app, () => this.settings.folder);
    this.addRibbonIcon('map-pinned', t('Мои места', 'My places'), () => this.openPlaces());
    this.addCommand({ id: 'open-places', name: t('Открыть карту мест', 'Open places map'), callback: () => this.openPlaces() });
    this.addSettingTab(new PlacesSettingsTab(this.app, this));
  }
  openPlaces(): void { if (this.modal) return; this.modal = new PlacesModal(this); this.modal.open(); }
  async saveSettings(): Promise<void> {
    setLanguage(this.settings.language); await this.saveData(this.settings);
    if (this.modal) { this.modal.close(); this.openPlaces(); }
  }
  onunload(): void { this.modal?.close(); }
}
