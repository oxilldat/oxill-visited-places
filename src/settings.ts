import { App, PluginSettingTab, type SettingDefinition, type SettingDefinitionGroup, type SettingDefinitionItem } from 'obsidian';
import type VisitedPlacesPlugin from './main';
import { safeFolder } from './core/place';
import { errorText, t } from './i18n';
import type { Language } from './i18n';
import { normalizeBindings } from './integrations/saved-forms';
import type { FormBindings } from './integrations/forms';
import { FormsConnectorSettings } from './ui/forms-settings';
import { formsApi } from './integrations/forms';
import { normalizeMarkers, type MarkerStyles } from './core/marker-style';
import { MarkerSettings } from './ui/marker-settings';
import authorAvatar from '../assets/ava.jpg';
export interface Settings { folder: string; remotePhotos: boolean; photoFolder: string; closeOnOpenNote: boolean; language: Language; markers: MarkerStyles; formsFolder: string; formBindings: FormBindings }
export function normalizeSettings(value: unknown): Settings {
  const data = value && typeof value === 'object' ? value as Partial<Settings> : {};
  let folder = 'Places';
  try { if (typeof data.folder === 'string') folder = safeFolder(data.folder); } catch { /* Retain a safe default. */ }
  let photoFolder = `${folder}/Photos`;
  try { if (typeof data.photoFolder === 'string') photoFolder = safeFolder(data.photoFolder); } catch { /* Safe default. */ }
  return { formsFolder: typeof data.formsFolder === 'string' && data.formsFolder.trim() ? data.formsFolder.trim().slice(0, 100) : 'Oxill Visited Places', formBindings: normalizeBindings(data.formBindings), markers: normalizeMarkers(data.markers), folder, remotePhotos: data.remotePhotos !== false, photoFolder, closeOnOpenNote: data.closeOnOpenNote !== false, language: data.language === 'ru' || data.language === 'en' ? data.language : 'auto' };
}
export class PlacesSettingsTab extends PluginSettingTab {
  private markerEditor = new MarkerSettings();
  private formsEditor: FormsConnectorSettings;
  hide(): void { this.markerEditor.close(); }
  constructor(app: App, private plugin: VisitedPlacesPlugin) { super(app, plugin); this.formsEditor = new FormsConnectorSettings(plugin, () => this.update()); }
  private group(heading: string, items: SettingDefinition[]): SettingDefinitionGroup {
    return { type: 'group', heading, cls: 'oxvp-settings-group', items };
  }
  getSettingDefinitions(): SettingDefinitionItem[] {
    let formsAvailable = false;
    try { const api = formsApi(this.app); formsAvailable = !!api.createForm && !!api.getForm && !!api.listForms; } catch { /* Optional connector. */ }
    if (!formsAvailable) return [
      this.group('', [{ name: t('Требуется Oxill Forms', 'Oxill Forms required'), desc: t('Установите и включите Oxill Forms для работы плагина.', 'Install and enable Oxill Forms to use this plugin.'), render: setting => {
        setting.addButton(button => button.setButtonText(t('Найти в каталоге', 'Find in catalog')).onClick(() => {
          createEl('a', { href: 'obsidian://show-plugin?id=oxill-forms' }).click();
        }).buttonEl.addClass('oxvp-catalog-button'));
      } }]),
      this.group('', [{ name: t('Зачем нужен Oxill Forms', 'Why Oxill Forms is needed'), desc: t('Oxill Forms открывает формы добавления и редактирования мест: в них вы проверяете название, координаты, описание и фотографии перед сохранением. После установки и включения Forms плагин автоматически создаст четыре служебные формы в отдельной папке Oxill Visited Places. Ничего настраивать вручную не нужно — затем можно открывать карту и добавлять места.', 'Oxill Forms provides the dialogs for adding and editing places, where you review the name, coordinates, description and photos before saving. After you install and enable Forms, four required forms are created automatically in a dedicated Oxill Visited Places folder. No manual setup is needed; you can then open the map and add places.'), render: setting => { setting.settingEl.addClass('oxvp-forms-explanation'); } }]),
    ];
    return [
      this.group('', [
        { name: t('Язык интерфейса', 'Interface language'), desc: t('Применяется к окну карты и настройкам.', 'Applies to the map window and settings.'), control: { type: 'dropdown', key: 'language', options: { auto: t('Как в Obsidian', 'Same as Obsidian'), ru: 'Русский', en: 'English' } } },
        { name: t('Закрывать карту при открытии заметки', 'Close map when opening a note'), desc: t('Выключите, чтобы оставить карту открытой поверх заметки.', 'Turn off to keep the map open over the note.'), control: { type: 'toggle', key: 'closeOnOpenNote' } },
      ]),
      this.group(t('Заметки', 'Notes'), [
        this.folderSetting('folder', t('Папка мест', 'Places folder'), t('Новые места сохраняются здесь. Карта читает также подпапки; существующие заметки не перемещаются.', 'New places are saved here. Subfolders are included; existing notes are not moved.')),
      ]),
      this.group(t('Маркеры статусов', 'Status markers'), (['wish', 'visited'] as const).map(status => ({
        name: status === 'wish' ? t('Хочу посетить', 'Want to visit') : t('Посещено', 'Visited'),
        desc: t('Иконка, цвет кружка и цвет иконки для этого статуса.', 'Icon, circle color and icon color for this status.'),
        render: setting => this.markerEditor.render(setting, this.plugin.settings.markers[status], async () => { await this.plugin.saveSettings(); this.update(); }),
      }))),
      this.group(t('Фотографии', 'Photos'), [
        this.folderSetting('photoFolder', t('Папка фотографий', 'Photo folder'), t('Для своих фотографий и снимков, сохранённых из карточки.', 'For your uploads and photos saved from place details.')),
        { name: t('Показывать фото из интернета', 'Show online photos'), desc: t('Загружать фото Яндекса и Google при просмотре карточки. Фото в хранилище показываются всегда.', 'Load Yandex and Google photos when viewing a place. Vault photos are always shown.'), control: { type: 'toggle', key: 'remotePhotos' } },
      ]),
      { type: 'group', cls: 'oxvp-author-group', items: [this.authorCard()] },
      { type: 'group', heading: 'Oxill Forms', cls: 'oxvp-settings-group', items: [...this.formsEditor.definitions(),
      {
        name: '', searchable: false,
        render: setting => {
          setting.settingEl.empty(); setting.settingEl.addClass('oxvp-connectors-info');
          const details = setting.settingEl.createEl('details');
          details.createEl('summary', { text: t('О коннекторах', 'About connectors') });
          const entries: [string, string][] = [
            ['Oxill Forms', t('Автоматически создаёт служебные формы в отдельной папке и использует их для добавления и редактирования мест.', 'Automatically creates required forms in a dedicated folder and uses them to add and edit places.')],
            [t('Яндекс Карты', 'Yandex Maps'), t('Импорт без API-ключа. Яндекс получает ссылку карточки; фото загружаются с avatars.mds.yandex.net. При ограничении доступа добавьте точку вручную.', 'Import without an API key. Yandex receives the card URL; photos load from avatars.mds.yandex.net. If access is restricted, add the point manually.')],
            ['Google Maps', t('Импорт без API-ключа. Google получает ссылку места; фото загружаются с googleusercontent.com. Недостающие сведения можно дополнить в форме.', 'Import without an API key. Google receives the place URL; photos load from googleusercontent.com. Missing details can be filled in the form.')],
            ['OpenFreeMap', t('Подложка загружается из интернета: провайдер получает запросы просматриваемых областей. Заметки и список доступны без подложки. Плагин Maps не требуется.', 'The background loads online: the provider receives requests for viewed areas. Notes and the list work without a background. The Maps plugin is not required.')],
          ];
          for (const [name, text] of entries) { const p = details.createEl('p'); p.createEl('strong', { text: name + '. ' }); p.appendText(text); }
        },
      }] },
    ];
  }
  getControlValue(key: string): unknown { return this.plugin.settings[key as keyof Settings]; }
  private authorCard(): SettingDefinition {
    return { name: '', searchable: false, render: setting => {
      setting.settingEl.empty(); setting.settingEl.addClass('oxvp-author-host');
      const card = setting.settingEl.createDiv('oxvp-author-card');
      card.createEl('img', { cls: 'oxvp-author-avatar', attr: { src: authorAvatar, alt: 'oxill' } });
      const copy = card.createDiv('oxvp-author-copy'); copy.createEl('strong', { text: 'oxill' });
      copy.createEl('p', { text: t('Связь, новости и поддержка разработки', 'Contact, updates and development support') });
      const links = card.createDiv('oxvp-author-links');
      const contacts = [
        ['Telegram', 'https://t.me/oxilldat', 'telegram', 'M21.7 3.4 18.5 19c-.2 1.1-.9 1.4-1.8.9l-4.9-3.6-2.4 2.3c-.3.3-.5.5-1 .5l.4-5 9-8.1c.4-.4-.1-.6-.6-.2L6.1 12.8 1.3 11.3c-1-.3-1-1 .2-1.5L20.3 2.6c.9-.3 1.7.2 1.4.8Z'],
        ['Boosty', 'https://boosty.to/oxilldat', 'boosty', 'm13.1 2-3.8 7.4 2.5.1-3.7 6.7 3.4.1L9.7 22c5.5-1.8 9-5.2 9-9.2 0-2.8-1.8-4.8-4.5-5.5L16.6 2h-3.5Zm-.8 17.1 1.2-4.4-2.6-.1 3.4-6.2c1.6.5 2.6 1.8 2.6 3.7 0 2.7-1.7 5-4.6 7Z'],
        ['YouTube', 'https://www.youtube.com/@oxilldat', 'youtube', 'M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.6 12 3.6 12 3.6s-7.5 0-9.4.5A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.5 9.4.5 9.4.5s7.5 0 9.4-.5a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8ZM9.6 15.6V8.4L15.8 12l-6.2 3.6Z'],
      ];
      for (const [label, href, brand, path] of contacts) {
        const link = links.createEl('a', { cls: `is-${brand}`, attr: { href: href!, title: label!, 'aria-label': label!, target: '_blank', rel: 'noopener noreferrer' } });
        const svg = createSvg('svg'); svg.setAttribute('viewBox', '0 0 24 24'); svg.setAttribute('aria-hidden', 'true');
        const shape = createSvg('path'); shape.setAttribute('d', path!); svg.appendChild(shape); link.appendChild(svg);
      }
    } };
  }
  async setControlValue(key: string, value: unknown): Promise<void> {
    if (key === 'language' && (value === 'auto' || value === 'ru' || value === 'en')) this.plugin.settings.language = value;
    else if ((key === 'remotePhotos' || key === 'closeOnOpenNote') && typeof value === 'boolean') this.plugin.settings[key] = value;
    else return;
    await this.plugin.saveSettings();
    if (key === 'language') this.update();
  }
  private folderSetting(key: 'folder' | 'photoFolder', name: string, desc: string): SettingDefinition {
    return { name, desc, render: setting => {
      const error = setting.descEl.createDiv({ cls: 'oxvp-setting-error', attr: { role: 'status' } });
      setting.addText(input => {
        input.setPlaceholder(key === 'folder' ? 'Places' : 'Places/Photos').setValue(this.plugin.settings[key]);
        input.inputEl.setAttribute('aria-label', name);
        const commit = async () => {
          try {
            const folder = safeFolder(input.getValue());
            if (folder === this.plugin.settings[key]) return;
            const previous = this.plugin.settings[key]; this.plugin.settings[key] = folder;
            try { await this.plugin.saveSettings(); } catch (failure) { this.plugin.settings[key] = previous; throw failure; }
            input.setValue(folder); error.empty(); input.inputEl.removeAttribute('aria-invalid');
          } catch (failure) { error.setText(errorText(failure)); input.inputEl.setAttribute('aria-invalid', 'true'); }
        };
        input.inputEl.addEventListener('blur', () => { void commit(); });
        input.inputEl.addEventListener('keydown', event => { if (event.key === 'Enter') { event.preventDefault(); input.inputEl.blur(); } });
        input.onChange(() => { error.empty(); input.inputEl.removeAttribute('aria-invalid'); });
      });
    } };
  }
}
