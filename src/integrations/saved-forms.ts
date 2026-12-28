import type { App } from 'obsidian';
import { PlaceError } from '../core/place';
import { compatibleForm, formDefinition, formsApi, type FormBindings, type FormRole } from './forms';
export const FORM_ROLES: FormRole[] = ['yandex', 'google', 'batch', 'place'];
export const emptyBindings = (): FormBindings => ({ yandex: '', google: '', batch: '', place: '' });
export function normalizeBindings(value: unknown): FormBindings {
  const raw = value && typeof value === 'object' ? value as Record<string, unknown> : {};
  const result = emptyBindings();
  for (const role of FORM_ROLES) if (typeof raw[role] === 'string') result[role] = raw[role].slice(0, 200);
  return result;
}
export async function ensureSavedForms(app: App, folder: string, photoFolder: string, bindings: FormBindings, persist: () => Promise<void>, active: () => boolean = () => true): Promise<void> {
  const api = formsApi(app);
  if (!api.createForm || !api.listForms || !api.getForm || !folder.trim()) throw new PlaceError('formsManagementError');
  if (!active()) return;
  await migrateFormNames(app, bindings, persist, active);
  for (const role of FORM_ROLES) {
    if (!active()) return;
    if (bindings[role]) {
      const selected = api.getForm(bindings[role]);
      const base = formDefinition(role, photoFolder).name;
      if (!selected && new RegExp(`^${base}[A-Z]*$`).test(bindings[role])) {
        // A Forms reinstall can remove its data while our references survive.
        // Restore only our own generated names, never arbitrary user forms.
        await api.createForm({ ...formDefinition(role, photoFolder), name: bindings[role], folder: folder.trim() });
        continue;
      }
      // Missing custom selections or incompatible existing forms need correction.
      if (!selected || !compatibleForm(selected, role)) throw new PlaceError('formSelectionError');
      continue;
    }
    const definition = { ...formDefinition(role, photoFolder), folder: folder.trim() };
    const base = definition.name; let suffix = 0;
    while (api.listForms().includes(definition.name)) {
      const existing = api.getForm(definition.name);
      if (existing?.folder === definition.folder && compatibleForm(existing, role)) break;
      definition.name = base + letterSuffix(++suffix);
    }
    if (!api.getForm(definition.name)) await api.createForm(definition);
    if (!active()) return;
    const previous = bindings[role]; bindings[role] = definition.name;
    try { await persist(); } catch (error) { bindings[role] = previous; throw error; }
  }
}

function letterSuffix(index: number): string {
  let value = index, result = '';
  while (value > 0) { value--; result = String.fromCharCode(65 + value % 26) + result; value = Math.floor(value / 26); }
  return result;
}
export async function migrateFormNames(app: App, bindings: FormBindings, persist: () => Promise<void>, active: () => boolean = () => true): Promise<void> {
  const api = formsApi(app); const names = api.listForms?.() ?? [];
  const legacy: Record<string, string> = { 'oxvp-yandex-link': 'oxvpYandexLink', 'oxvp-google-link': 'oxvpGoogleLink', 'oxvp-batch-links': 'oxvpBatchLinks', 'oxvp-place': 'oxvpPlace', 'visited-place': 'visitedPlace' };
  for (const oldName of names) {
    const baseName = oldName.replace(/-\d+$/, ''); const base = legacy[baseName];
    if (!base || !Object.values(bindings).includes(oldName)) continue;
    if (!active()) return;
    const role = FORM_ROLES.find(role => bindings[role] === oldName);
    const original = api.getForm?.(oldName);
    if (!role || !original || !compatibleForm(original, role)) continue;
    if (!api.renameForm) throw new PlaceError('formsManagementError');
    let next = base, suffix = 0;
    while (api.getForm?.(next)) next = base + letterSuffix(++suffix);
    await api.renameForm(oldName, next);
    if (!active()) return;
    let changed = false;
    for (const role of FORM_ROLES) if (bindings[role] === oldName) { bindings[role] = next; changed = true; }
    if (changed) await persist();
  }
  // Recover the usual rename if the form write completed before the bindings write.
  for (const role of FORM_ROLES) {
    if (!active()) return;
    const next = legacy[bindings[role]];
    if (next && !api.getForm?.(bindings[role])) {
      const form = api.getForm?.(next);
      if (!form || compatibleForm(form, role)) { bindings[role] = next; await persist(); }
    }
  }
}
