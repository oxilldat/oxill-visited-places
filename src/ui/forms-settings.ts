import type { SettingDefinition } from 'obsidian';
import type VisitedPlacesPlugin from '../main';
import { compatibleForm, formsApi, type FormRole } from '../integrations/forms';
import { FORM_ROLES } from '../integrations/saved-forms';
import { errorText, t } from '../i18n';
import { PlaceError } from '../core/place';
function title(role: FormRole): string { return { yandex: t('Яндекс Карты', 'Yandex Maps'), google: 'Google Maps', batch: t('Массовый импорт', 'Batch import'), place: t('Карточка места', 'Place details') }[role]; }
export class FormsConnectorSettings {
  constructor(private plugin: VisitedPlacesPlugin, private update: () => void) {}
  definitions(): SettingDefinition[] {
    const api = formsApi(this.plugin.app);
    return [
      { name: t('Служебные формы', 'Required forms'), desc: t('Формы создаются автоматически в отдельной папке Oxill Forms. Не удаляйте их и не меняйте поля: они нужны для добавления и редактирования мест.', 'Forms are created automatically in a dedicated Oxill Forms folder. Do not delete them or change their fields: they are needed to add and edit places.') },
      { name: '', searchable: false, render: setting => {
        setting.settingEl.empty(); setting.settingEl.addClass('oxvp-forms-location');
        const details = setting.settingEl.createEl('details'); details.createEl('summary', { text: t('Расположение и названия форм', 'Form locations and names') });
        details.createEl('p', { cls: 'oxvp-dialog-hint', text: t('Если вы перенесли или переименовали формы в Oxill Forms, укажите новые данные здесь. Это меняет привязки, не переносит сами формы.', 'If you moved or renamed forms in Oxill Forms, update their references here. This changes references without moving the forms.') });
        const folderLabel = details.createEl('label', { cls: 'oxvp-dialog-field' }); folderLabel.createSpan({ text: t('Папка форм', 'Forms folder') });
        const folder = folderLabel.createEl('input', { type: 'text', attr: { maxlength: '100' } }); folder.value = this.plugin.settings.formsFolder;
        const fields = new Map<FormRole, HTMLInputElement>();
        for (const role of FORM_ROLES) {
          const label = details.createEl('label', { cls: 'oxvp-dialog-field' }); label.createSpan({ text: title(role) });
          const input = label.createEl('input', { type: 'text' }); input.value = this.plugin.settings.formBindings[role];
          const form = api.getForm?.(input.value); if (form) input.title = form.title;
          fields.set(role, input);
        }
        const errorEl = details.createDiv({ cls: 'oxvp-setting-error', attr: { role: 'status' } });
        const save = details.createEl('button', { text: t('Сохранить расположение', 'Save references') });
        save.onclick = () => { void (async () => {
          save.disabled = true; errorEl.empty();
          try {
            const latest = formsApi(this.plugin.app); const target = folder.value.trim(); if (!target) throw new PlaceError('formFolderError');
            const next = { ...this.plugin.settings.formBindings };
            for (const role of FORM_ROLES) {
              const value = fields.get(role)?.value.trim() ?? '';
              const exact = latest.getForm?.(value);
              const candidates = (latest.listForms?.() ?? []).map(name => latest.getForm?.(name)).filter(form => form?.title === value && form.folder === target);
              const form = exact ?? (candidates.length === 1 ? candidates[0] : undefined);
              if (!form || !compatibleForm(form, role)) throw new PlaceError('formSelectionError'); next[role] = form.name;
            }
            const previous = { folder: this.plugin.settings.formsFolder, bindings: this.plugin.settings.formBindings };
            this.plugin.settings.formsFolder = target; this.plugin.settings.formBindings = next;
            try { await this.plugin.saveSettings(); } catch (error) { this.plugin.settings.formsFolder = previous.folder; this.plugin.settings.formBindings = previous.bindings; throw error; }
            this.update();
          } catch (error) { errorEl.setText(errorText(error)); } finally { save.disabled = false; }
        })(); };
      } },
    ];
  }
}
