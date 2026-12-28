import { Notice, Plugin } from 'obsidian';
import 'maplibre-gl/dist/maplibre-gl.css';
import '../styles.source.css';
import { PlaceStore } from './place-store';
import { normalizeSettings, PlacesSettingsTab, type Settings } from './settings';
import type { PlacesModal } from './ui/places-modal';
import { formsApi, type FormsApi } from './integrations/forms';
import { ensureSavedForms } from './integrations/saved-forms';
import { errorText, setLanguage, t } from './i18n';
export default class VisitedPlacesPlugin extends Plugin {
  settings: Settings = normalizeSettings(null);
  store!: PlaceStore;
  modal: PlacesModal | null = null;
  private connectedApi: FormsApi | null | undefined;
  private syncing: Promise<void> | null = null;
  private settingsTab!: PlacesSettingsTab;
  private stopped = false;
  async onload(): Promise<void> {
    this.stopped = false;
    this.settings = normalizeSettings(await this.loadData());
    setLanguage(this.settings.language);
    this.store = new PlaceStore(this.app, () => this.settings.folder);
    this.addRibbonIcon('map-pinned', t('Мои места', 'My places'), () => { void this.openPlaces(); });
    this.addCommand({ id: 'open-places', name: t('Открыть карту мест', 'Open places map'), callback: () => { void this.openPlaces(); } });
    this.settingsTab = new PlacesSettingsTab(this.app, this); this.addSettingTab(this.settingsTab);
    this.app.workspace.onLayoutReady(() => this.checkDependency());
    this.registerInterval(window.setInterval(() => this.checkDependency(), 1200));
  }
  requireForms(): boolean {
    try { const api = formsApi(this.app); return !!api.createForm && !!api.listForms && !!api.getForm; } catch { return false; }
  }
  async openPlaces(): Promise<void> {
    if (this.stopped || this.modal) return;
    if (!this.requireForms()) { new Notice(t('Установите и включите Oxill Forms. Ссылка скачивания есть в настройках «Моих мест».', 'Install and enable Oxill Forms. The download link is in My places settings.')); return; }
    try { await this.syncForms(); } catch (error) { new Notice(errorText(error)); return; }
    if (this.stopped || !this.requireForms() || this.modal) return;
    const { PlacesModal } = await import('./ui/places-modal');
    if (this.stopped || !this.requireForms() || this.modal) return;
    this.modal = new PlacesModal(this); this.modal.open();
  }
  private checkDependency(): void {
    if (this.stopped) return;
    let api: FormsApi | null = null; try { api = formsApi(this.app); } catch { /* Dependency unavailable. */ }
    if (api === this.connectedApi) return;
    this.connectedApi = api; this.settingsTab.update();
    if (!this.requireForms()) { this.modal?.close(); return; }
    void this.syncForms().then(() => { if (!this.stopped) this.settingsTab.update(); }).catch(error => { if (!this.stopped) new Notice(errorText(error)); });
  }
  async syncForms(): Promise<void> {
    if (this.stopped) return;
    if (this.syncing) return this.syncing;
    const api = formsApi(this.app);
    this.syncing = ensureSavedForms(this.app, this.settings.formsFolder, this.settings.photoFolder, this.settings.formBindings, () => this.saveData(this.settings), () => !this.stopped && this.requireForms() && formsApi(this.app) === api);
    try { await this.syncing; } finally { this.syncing = null; }
  }
  async saveSettings(): Promise<void> {
    setLanguage(this.settings.language); await this.saveData(this.settings);
    if (this.modal) { this.modal.close(); await this.openPlaces(); }
  }
  onunload(): void { this.stopped = true; this.modal?.close(); }
}
