import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { App, PluginManifest } from 'obsidian';
import VisitedPlacesPlugin from '../src/main';
import { PlacesSettingsTab } from '../src/settings';
import { App as MockApp, notices } from './obsidian-mock';
import { PlacesModal } from './modal-lifecycle-mock';
import type { FormDefinition } from '../src/integrations/forms';

function fixture(auto = false) {
  const callbacks: (() => void)[] = [];
  let ready = () => {};
  const app = Object.assign(new MockApp(), {
    workspace: { onLayoutReady: (callback: () => void) => { ready = callback; } },
    plugins: { plugins: {} as Record<string, { api: ReturnType<typeof apiFixture>['api'] }> },
  });
  const plugin = new VisitedPlacesPlugin(app as unknown as App, {} as PluginManifest);
  const runtime = plugin as unknown as { storedData: unknown; writes: unknown[] };
  runtime.storedData = { autoCreateForms: auto };
  const descriptor = Object.getOwnPropertyDescriptor(globalThis, 'window');
  Object.defineProperty(globalThis, 'window', { configurable: true, value: { setInterval: (callback: () => void) => { callbacks.push(callback); return callbacks.length; } } });
  return { app, plugin, runtime, ready: () => ready(), tick: () => callbacks.forEach(callback => callback()), dispose: () => { plugin.onunload(); if (descriptor) Object.defineProperty(globalThis, 'window', descriptor); else Reflect.deleteProperty(globalThis, 'window'); } };
}
function apiFixture() {
  const forms: FormDefinition[] = [];
  const api = {
    openForm: async () => ({ ok: false, getData: () => ({}) }),
    listForms: () => forms.map(form => form.name), getForm: (name: string) => forms.find(form => form.name === name),
    listFormFolders: () => [...new Set(forms.map(form => form.folder ?? ''))],
    createForm: async (form: FormDefinition) => { forms.push(structuredClone(form)); },
  };
  return { api, forms };
}
test('without Forms: map is blocked, working settings are hidden, no data is written', async () => {
  const f = fixture(true); try {
    const opened = PlacesModal.opens;
    await f.plugin.onload(); f.ready(); await f.plugin.openPlaces();
    assert.equal(PlacesModal.opens, opened); assert.equal(f.plugin.modal, null);
    const definitions = new PlacesSettingsTab(f.app as unknown as App, f.plugin).getSettingDefinitions();
    assert.equal(definitions.length, 2); assert.ok(JSON.stringify(definitions).includes('Требуется Oxill Forms'));
    assert.equal(f.runtime.writes.length, 0); assert.ok(notices.some(message => message.includes('Oxill Forms')));
  } finally { f.dispose(); }
});
test('Forms can be enabled after startup, and disabling it closes the map', async () => {
  const f = fixture(); const dependency = apiFixture(); try {
    await f.plugin.onload(); f.ready(); f.app.plugins.plugins['oxill-forms'] = { api: dependency.api }; f.tick();
    await f.plugin.openPlaces(); const modal = f.plugin.modal as unknown as PlacesModal; assert.ok(modal);
    Reflect.deleteProperty(f.app.plugins.plugins, 'oxill-forms'); f.tick();
    assert.equal(modal.closed, true); assert.equal(f.plugin.modal, null);
    f.app.plugins.plugins['oxill-forms'] = { api: dependency.api }; f.tick(); await f.plugin.openPlaces(); assert.ok(f.plugin.modal);
  } finally { f.dispose(); }
});
test('forms are created automatically and repeated lifecycle checks do not create duplicates', async () => {
  const f = fixture(); const forms = apiFixture(); try {
    f.app.plugins.plugins['oxill-forms'] = { api: forms.api }; await f.plugin.onload(); f.ready(); f.tick();
    await f.plugin.syncForms();
    await Promise.all([f.plugin.syncForms(), f.plugin.syncForms(), f.plugin.syncForms()]);
    assert.equal(forms.forms.length, 4); assert.equal(f.runtime.writes.length, 4);
    f.tick(); await f.plugin.syncForms(); assert.equal(forms.forms.length, 4); assert.equal(f.runtime.writes.length, 4);
  } finally { f.dispose(); }
});
test('automatic forms are created when the dependency becomes available later', async () => {
  const f = fixture(true); const forms = apiFixture(); try {
    await f.plugin.onload(); f.ready(); assert.equal(forms.forms.length, 0);
    f.app.plugins.plugins['oxill-forms'] = { api: forms.api }; f.tick(); await f.plugin.syncForms();
    assert.equal(forms.forms.length, 4); assert.ok(forms.forms.every(form => form.folder === 'Oxill Visited Places'));
  } finally { f.dispose(); }
});
test('an unload before layout readiness must not create forms later', async () => {
  const f = fixture(true); const forms = apiFixture(); try {
    await f.plugin.onload(); f.app.plugins.plugins['oxill-forms'] = { api: forms.api }; f.plugin.onunload(); f.ready();
    await new Promise(resolve => setImmediate(resolve)); assert.equal(forms.forms.length, 0);
  } finally { f.dispose(); }
});

test('unload during initialization prevents later form creation and settings writes', async () => {
 const f=fixture();const forms=apiFixture();let release!:()=>void;const gate=new Promise<void>(resolve=>{release=resolve});
 forms.api.createForm=async form=>{forms.forms.push(structuredClone(form));await gate};
 try{f.app.plugins.plugins['oxill-forms']={api:forms.api};await f.plugin.onload();f.ready();const pending=f.plugin.syncForms();
 await new Promise(resolve=>setImmediate(resolve));f.plugin.onunload();release();await pending;assert.equal(forms.forms.length,1);assert.equal(f.runtime.writes.length,0);
 }finally{release();f.dispose()}
});

test('registered Open places map command opens exactly one modal', async () => {
 const f=fixture();const forms=apiFixture();try {
 f.app.plugins.plugins['oxill-forms']={api:forms.api};await f.plugin.onload();await f.plugin.syncForms();
 const runtime=f.plugin as unknown as {commands:{id:string;callback:()=>unknown}[]};const command=runtime.commands.find(command=>command.id==='open-places');assert.ok(command);
 const before=PlacesModal.opens;command.callback();command.callback();
 for(let n=0;n<10&&!f.plugin.modal;n++)await new Promise(resolve=>setImmediate(resolve));
 assert.ok(f.plugin.modal);assert.equal(PlacesModal.opens,before+1);
 }finally{f.dispose()}
});
