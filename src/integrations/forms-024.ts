import type { FormDefinition, FormsApi } from './forms';
interface Forms024 {
  manifest?: { version?: string };
  settings?: { folders?: string[] };
  updateSettings?: (patch: { forms: FormDefinition[]; folders: string[] }) => Promise<void>;
  refreshCommands?: () => void;
}
const adapters = new WeakMap<object, FormsApi>();
// Forms 0.2.4 exposes reading through api, and persistence through its plugin
// methods. Keep this compatibility bridge isolated; never write data.json.
export function forms024Api(plugin: object, api: FormsApi): FormsApi {
  if (api.createForm && api.renameForm) return api;
  const legacy = plugin as Forms024;
  if (legacy.manifest?.version !== '0.2.4' || !legacy.updateSettings || !legacy.refreshCommands || !api.listForms || !api.getForm) return api;
  const cached = adapters.get(plugin); if (cached) return cached;
  let queue = Promise.resolve();
  const all = () => api.listForms!().map(name => api.getForm!(name)).filter(form => form !== undefined);
  const folders = (forms: FormDefinition[]) => [...new Set([...(legacy.settings?.folders ?? []), ...forms.map(form => form.folder ?? '').filter(Boolean)])];
  const write = (change: (forms: FormDefinition[]) => FormDefinition[]) => {
    const operation = queue.then(async () => {
      const previous = all(); const previousFolders = [...(legacy.settings?.folders ?? [])];
      const next = change(previous);
      try { await legacy.updateSettings!({ forms: next, folders: folders(next) }); }
      catch (error) {
        // updateSettings assigns before saving; restore the prior in-memory list
        // through that same method if persistence fails.
        try { await legacy.updateSettings!({ forms: previous, folders: previousFolders }); } catch { /* Preserve original failure. */ }
        throw error;
      }
      legacy.refreshCommands!();
    });
    queue = operation.catch(() => {}); return operation;
  };
  const adapter: FormsApi = {
    openForm: (definition, options) => api.openForm(definition, options),
    listForms: () => api.listForms!(), getForm: name => api.getForm!(name), listFormFolders: () => folders(all()),
    createForm: definition => {
      const copy = structuredClone(definition);
      return write(forms => {
        if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(copy.name)) throw new Error('Invalid form identifier');
        if (forms.some(form => form.name === copy.name)) throw new Error('Form already exists');
        return [...forms, copy];
      });
    },
    moveForm: (name, folder) => write(forms => {
      if (!forms.some(form => form.name === name)) throw new Error('Form not found');
      return forms.map(form => form.name === name ? { ...form, folder: folder.trim() } : form);
    }),
    renameForm: (name, nextName) => write(forms => {
      if (!/^[A-Za-z][A-Za-z0-9_]*$/.test(nextName)) throw new Error('Invalid form identifier');
      if (!forms.some(form => form.name === name)) throw new Error('Form not found');
      if (name !== nextName && forms.some(form => form.name === nextName)) throw new Error('Form already exists');
      return forms.map(form => form.name === name ? { ...form, name: nextName } : form);
    }),
  };
  adapters.set(plugin, adapter); return adapter;
}
