import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { parseYandexHtml, yandexLink, decodeHtml } from '../src/core/yandex';
import { fromFrontmatter, frontmatterFor, localPhoto, randomPlace, sameSource, matchesPlace, safeFilename, safeFolder, safePhoto, validateDraft, type PlaceDraft } from '../src/core/place';
import { googleLink, googleResource, parseGoogleHtml } from '../src/core/google';
import { importLinks, linkProvider } from '../src/core/import-links';
import { imageExtension } from '../src/integrations/photos';
import { PlaceStore, splitNote } from '../src/place-store';
import { MARKER_COLORS, normalizeMarkers } from '../src/core/marker-style';
import { askPlace, compatibleForm, formDefinition, formsApi, selectedForm, type FormDefinition } from '../src/integrations/forms';
import { emptyBindings, ensureSavedForms, normalizeBindings, migrateFormNames, FORM_ROLES } from '../src/integrations/saved-forms';
import { forms024Api } from '../src/integrations/forms-024';

test('marker settings preserve legacy defaults and reject arbitrary colors and malformed icons', () => {
  assert.equal(MARKER_COLORS.length, 15);
  assert.deepEqual(normalizeMarkers(null), { wish: { color: 'purple', icon: 'bookmark', ink: 'white' }, visited: { color: 'green', icon: 'check', ink: 'white' } });
  const styles = normalizeMarkers({ wish: { color: '#ff0011', icon: '<svg>', ink: 'red' }, visited: { color: 'blue', icon: 'camera', ink: 'black' } });
  assert.deepEqual(styles.wish, { color: 'purple', icon: 'bookmark', ink: 'white' });
  assert.deepEqual(styles.visited, { color: 'blue', icon: 'camera', ink: 'black' });
  styles.wish.color = 'red'; assert.equal(normalizeMarkers(undefined).wish.color, 'purple');
});
import { App as MockApp } from './obsidian-mock';
import type { App } from 'obsidian';
import { stringify } from 'yaml';
const source = 'https://yandex.ru/maps/org/test/123/';
const fixture = (extra = '', id = '123') => `<html><title>Карточка</title><h1>Парк &amp; сад<span></span></h1>
<div data-id="${id}" data-coordinates="39.032069,45.041261"></div>
<a class="business-contacts-view__address-link">Краснодар, улица Разведчика Леонова</a>
<div class="business-story-entry-view__description">Описание &quot;парка&quot;.</div>
<meta property="og:image" content="https://avatars.mds.yandex.net/get-altay/1/photo/L_height">${extra}</html>`;
const draft = (): PlaceDraft => parseYandexHtml(fixture(), source);
test('real HTML fixtures: all required fields and organization coordinates', () => {
  for (const [file, name, lat, lng] of [
    ['pushkin', 'Пушкинъ', 55.763722, 37.604930], ['hermitage', 'Государственный Эрмитаж', 59.939868, 30.314583], ['park', 'Парк Краснодар', 45.041261, 39.032069],
  ] as const) {
    const data = JSON.parse(readFileSync(`tests/fixtures/${file}.json`, 'utf8')) as { html: string; url: string };
    const place = parseYandexHtml(data.html, data.url);
    assert.equal(place.name, name); assert.equal(place.latitude, lat); assert.equal(place.longitude, lng);
    assert.ok(place.address); assert.ok(place.description); assert.ok(place.photos.length >= 1);
  }
});
test('URL validation rejects untrusted hosts, credentials, ports and non-card links', () => {
  for (const link of ['http://yandex.ru/maps/org/test/123/', 'https://yandex.ru.evil.org/maps/org/test/123/', 'https://user:pass@yandex.ru/maps/org/test/123/', 'https://yandex.ru:444/maps/org/test/123/', 'https://yandex.ru/maps/?ll=1,2', 'file:///tmp/test']) assert.throws(() => yandexLink(link), /linkError/);
});
test('long, localized and short Yandex links accepted, tracking removed', () => {
  assert.equal(yandexLink(`${source}?ll=0,0&z=2#x`).url, source);
  assert.equal(yandexLink('https://yandex.kz/maps/ru/org/name/123/').id, '123');
  assert.equal(yandexLink('https://yandex.ru/maps/-/CPWQvgA').id, '');
});
test('extracts actual coordinates, not URL map center, and decodes text', () => {
  const place = parseYandexHtml(fixture(), `${source}?ll=0,0`);
  assert.equal(place.latitude, 45.041261); assert.equal(place.longitude, 39.032069);
  assert.equal(place.name, 'Парк & сад'); assert.equal(place.description, 'Описание "парка".');
});
test('rejects unrelated organization coordinates', () => assert.throws(() => parseYandexHtml(fixture('', '999'), source), /parseError/));
test('missing description remains empty instead of importing reviews', () => {
  const html = fixture().replace(/<div class="business-story-entry-view__description">.*?<\/div>/, '<div>Отзыв посетителя</div>');
  assert.equal(parseYandexHtml(html, source).description, '');
});
test('rejects CAPTCHA and oversized pages', () => {
  assert.throws(() => parseYandexHtml('<title>Вы не робот?</title>', source), /blockedError/);
  assert.throws(() => parseYandexHtml('x'.repeat(4_000_001), source), /sizeError/);
});
test('corrupted optional JSON does not prevent cover import', () => assert.equal(parseYandexHtml(fixture('<script type="application/json">{bad</script>'), source).photos.length, 1));
test('gallery selects matching organization, deduplicates sizes, rejects foreign images', () => {
  const json = { items: [{ id: '123', photos: { items: [{ urlTemplate: 'https://avatars.mds.yandex.net/get-altay/1/photo/%s' }, { urlTemplate: 'https://evil.org/image/%s' }, { urlTemplate: 'https://avatars.mds.yandex.net/get-altay/2/other/%s' }] } }, { id: '999', photos: { items: [{ urlTemplate: 'https://avatars.mds.yandex.net/get-altay/3/unrelated/%s' }] } }] };
  const place = parseYandexHtml(fixture(`<script type="application/json">${JSON.stringify(json)}</script>`), source);
  assert.equal(place.photos.length, 2); assert.ok(place.photos[0]?.endsWith('/XXL_height')); assert.ok(!place.photos.join().includes('unrelated'));
});
test('image URL whitelist', () => {
  for (const value of ['javascript:alert(1)', 'https://avatars.mds.yandex.net.evil.org/get-altay/a', 'https://avatars.mds.yandex.net/get-yapic/a', 'https://u:p@avatars.mds.yandex.net/get-altay/a']) assert.equal(safePhoto(value), '');
});
test('range and date validation includes invalid calendar days', () => {
  for (const pair of [[91, 0], [0, -181], [NaN, 0], [Infinity, 0]]) assert.throws(() => validateDraft({ ...draft(), latitude: pair[0]!, longitude: pair[1]! }), /coordinateError/);
  assert.throws(() => validateDraft({ ...draft(), visitedOn: '2026-02-30' }), /dateError/);
  assert.equal(validateDraft({ ...draft(), visitedOn: '2024-02-29' }).visitedOn, '2024-02-29');
});
test('coordinates stored as Maps-compatible list, survive round trip', () => {
  const input = draft(); const place = fromFrontmatter('Places/Test.md', frontmatterFor(input)); assert.ok(place);
  assert.equal(place.latitude, input.latitude); assert.equal(place.longitude, input.longitude); assert.equal(place.status, 'wish');
});
test('malformed frontmatter ignored without converting empty coordinates to zero', () => {
  for (const coordinates of [null, [], ['', ''], ['oops', '2'], [1, 2, 3], [false, 0]]) assert.equal(fromFrontmatter('a.md', { oxill_place: true, coordinates }), null);
  assert.equal(fromFrontmatter('a.md', { coordinates: [0, 0] }), null);
  assert.equal(fromFrontmatter('a.md', { oxill_place: true, coordinates: [0, 0] })?.latitude, 0);
});
test('folders cannot traverse or target plugin configuration', () => {
  for (const folder of ['../Other', 'Places/../Other', '.obsidian/plugins', 'C:/vault', '/tmp', 'Places//Other']) assert.throws(() => safeFolder(folder), /folderError/);
  assert.equal(safeFolder('Trips\\Places/'), 'Trips/Places');
});
test('safe filenames and reserved Windows names', () => {
  assert.equal(safeFilename('CON'), '_CON'); assert.ok(!/[\/\\:*?\[\]#]/.test(safeFilename('../[Test]: a/b?')));
});
test('filters search address and category, retaining status semantics', () => {
  const place = { ...draft(), path: 'a.md', category: 'Парк' };
  assert.ok(matchesPlace(place, 'wish', 'краснодар')); assert.equal(matchesPlace(place, 'visited', ''), false); assert.ok(matchesPlace(place, 'all', 'парк'));
});
test('HTML entity decoder tolerates malformed codepoints', () => assert.equal(decodeHtml('&#x110000; &lt;x&gt;'), ' <x>'));
const storeFixture = () => { const app = new MockApp(); return { app, store: new PlaceStore(app as unknown as App, () => 'Places') }; };
function connectorFixture() {
  const forms: FormDefinition[] = [];
  const api = { renameForm: async (oldName: string, nextName: string) => { if (forms.some(form => form.name === nextName)) throw new Error('conflict'); const form = forms.find(form => form.name === oldName); if (!form) throw new Error('missing'); form.name = nextName; }, openForm: async () => ({ ok: false, getData: () => ({}) }), listForms: () => forms.map(form => form.name), getForm: (name: string) => forms.find(form => form.name === name), createForm: async (form: FormDefinition) => { if (forms.some(existing => existing.name === form.name)) throw new Error('conflict'); forms.push(structuredClone(form)); } };
  const app = Object.assign(new MockApp(), { plugins: { plugins: { 'oxill-forms': { api } } } });
  return { app: app as unknown as App, forms };
}
test('connector creates dedicated saved forms once and preserves conflicting user forms', async () => {
  const { app, forms } = connectorFixture(); const bindings = emptyBindings();
  forms.push({ ...formDefinition('place', 'Images'), folder: 'User forms', title: 'User form' });
  const original = JSON.stringify(forms[0]); let writes = 0;
  await ensureSavedForms(app, 'My places forms', 'Images', bindings, async () => { writes++; });
  assert.equal(forms.length, 5); assert.equal(writes, 4); assert.equal(JSON.stringify(forms[0]), original);
  assert.notEqual(bindings.place, forms[0]?.name); assert.ok(forms.slice(1).every(form => form.folder === 'My places forms'));
  await ensureSavedForms(app, 'Other target', 'Images', bindings, async () => { writes++; });
  assert.equal(forms.length, 5); assert.equal(writes, 4);
  assert.equal(selectedForm(app, 'place', 'Images', bindings).name, bindings.place);
});
test('missing selected form is reported, not silently recreated or replaced', async () => {
  const { app, forms } = connectorFixture(); const bindings = { ...emptyBindings(), yandex: 'deleted' };
  await assert.rejects(() => ensureSavedForms(app, 'Folder', 'Images', bindings, async () => {}), /formSelectionError/);
  assert.equal(forms.length, 0); assert.throws(() => selectedForm(app, 'yandex', '', bindings), /formSelectionError/);
  assert.throws(() => formsApi(new MockApp() as unknown as App), /formsError/);
});
test('saved form compatibility checks field names, types and stable status values', () => {
  const form = formDefinition('place', 'Images'); assert.ok(compatibleForm(form, 'place'));
  assert.equal(compatibleForm({ ...form, fields: form.fields.slice(1) }, 'place'), false);
  const broken = structuredClone(form); const status = broken.fields.find(field => field.name === 'status');
  if (status) status.input = { type: 'select', source: 'fixed', options: [{ value: 'other', label: 'Other' }] };
  assert.equal(compatibleForm(broken, 'place'), false);
  assert.deepEqual(normalizeBindings({ place: 17, google: 'my-form' }), { ...emptyBindings(), google: 'my-form' });
});
test('connector persistence failure can be retried without duplicate forms', async () => {
  const { app, forms } = connectorFixture(); const bindings = emptyBindings();
  await assert.rejects(() => ensureSavedForms(app, 'Folder', 'Images', bindings, async () => { throw new Error('disk'); }), /disk/);
  assert.equal(bindings.yandex, ''); assert.equal(forms.length, 1);
  await ensureSavedForms(app, 'Folder', 'Images', bindings, async () => {});
  assert.equal(forms.length, 4);
});
test('place dialog uses the selected saved definition while passing imported values', async () => {
  const saved = { ...formDefinition('place', 'Custom photos'), name: 'my-place-form', title: 'My saved form' };
  let opened: string | FormDefinition | undefined;
  let values: unknown;
  const app = Object.assign(new MockApp(), { plugins: { plugins: { 'oxill-forms': { api: {
    getForm: (name: string) => name === saved.name ? saved : undefined,
    openForm: async (definition: string | FormDefinition, options?: { values: unknown }) => { opened = definition; values = options?.values; return { ok: false, getData: () => ({}) }; },
  } } } } });
  assert.equal(await askPlace(app as unknown as App, draft(), false, 'Images', { ...emptyBindings(), place: saved.name }), null);
  assert.equal(typeof opened === 'object' && opened.title, 'My saved form');
  assert.equal((values as { name: string }).name, draft().name);
});
test('store creates Markdown and directories, reads all fields and personal text back', async () => {
  const { app, store } = storeFixture();
  const saved = await store.create({ ...draft(), personalNotes: 'Мои впечатления\n\n[[Связанная заметка]]' });
  assert.ok(app.vault.contents.get(saved.path)?.startsWith('---\n'));
  const result = await store.list(); assert.equal(result.places.length, 1);
  assert.equal(result.places[0]?.description, draft().description); assert.ok(result.places[0]?.personalNotes.includes('[[Связанная заметка]]'));
});
test('store rejects duplicate Yandex ID and retains existing note', async () => {
  const { store } = storeFixture(); await store.create(draft());
  await assert.rejects(() => store.create({ ...draft(), name: 'Different name' }), /duplicateError/);
  assert.equal((await store.list()).places.length, 1);
});
test('identical filenames with distinct IDs never overwrite notes', async () => {
  const { store } = storeFixture(); const a = await store.create(draft()); const b = await store.create({ ...draft(), yandexId: '456' });
  assert.notEqual(a.path, b.path); assert.equal((await store.list()).places.length, 2);
});
test('edit preserves unknown frontmatter and user body', async () => {
  const { app, store } = storeFixture(); const a = await store.create(draft());
  const originalRaw = app.vault.contents.get(a.path)!; const parts = splitNote(originalRaw);
  app.vault.contents.set(a.path, `---\n${stringify({ ...parts.fm, user_owned: { nested: true }, tags: ['travel'] })}---\n${parts.body}`);
  const original = await store.read(a.path); await store.update(original, { ...original, status: 'visited' });
  const updated = splitNote(app.vault.contents.get(a.path)!);
  assert.deepEqual(updated.fm.user_owned, { nested: true }); assert.deepEqual(updated.fm.tags, ['travel']);
  assert.equal(updated.body, original.personalNotes); assert.equal(updated.fm.place_status, 'visited');
});
test('external edits while form is open prevent stale overwrite', async () => {
  const { app, store } = storeFixture(); const original = await store.create(draft());
  app.vault.contents.set(original.path, app.vault.contents.get(original.path)! + '\nExternal edit');
  await assert.rejects(() => store.update(original, { ...original, name: 'Changed' }), /changedError/);
  assert.ok(app.vault.contents.get(original.path)?.endsWith('External edit'));
});
test('malformed notes counted, ordinary notes ignored, outside folder excluded', async () => {
  const { app, store } = storeFixture(); await store.create(draft());
  await app.vault.create('Places/broken.md', '---\noxill_place: true\ncoordinates: [oops, 0]\n---\n');
  await app.vault.create('Places/normal.md', 'My regular note');
  await app.vault.create('Other/another.md', `---\n${stringify(frontmatterFor({ ...draft(), yandexId: '789' }))}---\n`);
  const result = await store.list(); assert.equal(result.places.length, 1); assert.equal(result.invalid, 1);
});
test('Bases creation does not overwrite existing configuration', async () => {
  const { store } = storeFixture(); await store.create(draft()); const a = await store.createBase(); const b = await store.createBase(); assert.notEqual(a.path, b.path);
});
test('Google URL whitelist rejects credentials, spoofed hosts and non-map routes', () => {
  for (const link of ['http://www.google.com/maps/place/Test', 'https://google.com.evil.org/maps/place/Test', 'https://www.google.com/url?q=abc', 'https://user:p@www.google.com/maps/place/Test', 'https://www.google.com:444/maps/place/Test', 'https://maps.app.goo.gl.evil.org/id']) assert.throws(() => googleLink(link), /googleLinkError/);
  assert.ok(googleLink('https://maps.app.goo.gl/cADU5XrTVdPgdrpd9'));
  assert.ok(googleLink('https://goo.gl/maps/example'));
});
test('Google real British Museum response: exact point, address, description and selected-place photo', () => {
  const data = JSON.parse(readFileSync('tests/fixtures/google-british-museum.json', 'utf8')) as { html: string; url: string; details: string };
  const place = parseGoogleHtml(data.html, data.url, data.details);
  assert.equal(place.provider, 'google'); assert.equal(place.name, 'Британский музей');
  assert.equal(place.latitude, 51.5194133); assert.equal(place.longitude, -0.1269566);
  assert.ok(place.address.includes('Great Russell')); assert.ok(place.description.includes('Музей')); assert.ok(place.photos.length >= 1);
  assert.equal(place.googleId, '0x48761b323093d307:0x2fb199016d5642a7');
});
test('Google Eiffel fallback never substitutes map center or generic SEO text', () => {
  const data = JSON.parse(readFileSync('tests/fixtures/google-eiffel.json', 'utf8')) as { html: string; url: string };
  const place = parseGoogleHtml(data.html, data.url, 'binary response');
  assert.equal(place.name, 'Eiffel Tower'); assert.equal(place.latitude, 48.8583701); assert.equal(place.longitude, 2.2944813);
  assert.equal(place.description, ''); assert.equal(place.address, ''); assert.deepEqual(place.photos, []);
});
test('Google center-only link fails rather than creating a wrong pin', () => {
  assert.throws(() => parseGoogleHtml('<title>Google Maps</title>', 'https://www.google.com/maps/place/Test/@10,20,17z'), /googlePointError/);
});
test('Google resource must be declared by HTML and stay on the exact Google route', () => {
  assert.equal(googleResource('<link href="https://evil.org/maps/preview/place?q=foo">'), '');
  assert.equal(googleResource('<link href="https://www.google.com/url?q=foo">'), '');
});
test('Google consent or CAPTCHA surfaces as an explicit error', () => assert.throws(() => parseGoogleHtml('<title>Before you continue to Google</title>', 'https://maps.app.goo.gl/example'), /googleBlockedError/));
test('Google refuses detail data for a different place ID', () => {
  const data = JSON.parse(readFileSync('tests/fixtures/google-british-museum.json', 'utf8')) as { html: string; url: string; details: string };
  const record = JSON.parse(data.details.replace(/^\)\]\}'\s*/, ''));
  record[6][10] = '0x1:0x2'; record[6][11] = 'Wrong';
  const place = parseGoogleHtml(data.html, data.url, JSON.stringify(record));
  assert.notEqual(place.name, 'Wrong'); assert.equal(place.address, '');
});
test('mixed batch validates all links and deduplicates before starting', () => {
  const google = 'https://maps.app.goo.gl/example'; assert.deepEqual(importLinks(`${source}\n${google}\n${source}`), [source, google]);
  assert.equal(linkProvider(source), 'yandex'); assert.equal(linkProvider(google), 'google');
  assert.throws(() => importLinks('https://evil.org'), /importLinkError/);
  assert.throws(() => importLinks(''), /batchSizeError/);
  assert.throws(() => importLinks(Array.from({ length: 26 }, (_, i) => `https://maps.app.goo.gl/id${i}`).join('\n')), /batchSizeError/);
});
test('initial random card handles empty, single and deterministic multiple choices', () => {
  const a = { ...draft(), path: 'a.md' }, b = { ...draft(), path: 'b.md' };
  assert.equal(randomPlace([]), ''); assert.equal(randomPlace([a], () => 0.9), 'a.md');
  assert.equal(randomPlace([a, b], () => 0), 'a.md'); assert.equal(randomPlace([a, b], () => 0.8), 'b.md');
});
test('local photo paths are vault-relative and accept Forms links', () => {
  assert.equal(localPhoto('[[Places/Photos/test.jpg]]'), 'Places/Photos/test.jpg');
  for (const path of ['../test.jpg', '/test.png', '.obsidian/test.jpg', 'file:///test.jpg', 'https://evil.org/test.jpg', 'Places/test.exe']) assert.equal(localPhoto(path), '');
});
test('Google photos allowed, map tiles and author avatars excluded', () => {
  assert.ok(safePhoto('https://lh3.googleusercontent.com/grass-cs/abc=w203-h191-k-no'));
  assert.equal(safePhoto('https://lh3.googleusercontent.com/a/author'), '');
  assert.equal(safePhoto('https://maps.google.com/maps/api/staticmap?center=1,2'), '');
});
test('image signatures reject HTML responses and identify supported images', () => {
  assert.equal(imageExtension(new TextEncoder().encode('<html>Error</html>')), null);
  assert.equal(imageExtension(new Uint8Array([255, 216, 255])), 'jpg');
  assert.equal(imageExtension(new Uint8Array([137,80,78,71,13,10,26,10])), 'png');
  assert.equal(imageExtension(new TextEncoder().encode('RIFF1234WEBP')), 'webp');
});
test('local attachment persists without changing remote photos or personal notes', async () => {
  const { store } = storeFixture(); const saved = await store.create({ ...draft(), personalNotes: 'Keep my note' });
  const changed = await store.attachPhoto(saved.path, 'Places/Photos/test.jpg');
  assert.deepEqual(changed.localPhotos, ['Places/Photos/test.jpg']); assert.deepEqual(changed.photos, saved.photos); assert.equal(changed.personalNotes, saved.personalNotes);
});
test('Google and legacy Yandex notes round-trip without losing source identity', () => {
  const google = { ...draft(), provider: 'google' as const, googleId: '0x1:0x2', yandexId: '', sourceUrl: 'https://www.google.com/maps/place/Test/!1s0x1:0x2!3d1!4d2', localPhotos: ['Places/Photos/a.jpg'] };
  const restored = fromFrontmatter('a.md', frontmatterFor(google)); assert.ok(restored); assert.ok(sameSource(google, restored)); assert.deepEqual(restored.localPhotos, google.localPhotos);
  const legacy = fromFrontmatter('old.md', { oxill_place: true, coordinates: [1, 2], yandex_url: source, yandex_id: '123' });
  assert.equal(legacy?.provider, 'yandex'); assert.equal(legacy?.sourceUrl, source);
});

test('generated form IDs and collision suffixes contain Latin letters only', async () => {
  for (const role of FORM_ROLES) assert.match(formDefinition(role, 'Photos').name, /^[A-Za-z]+$/);
  const { app, forms } = connectorFixture(); forms.push({ ...formDefinition('place', 'Photos'), folder: 'Other' });
  const bindings = emptyBindings(); await ensureSavedForms(app, 'Dedicated', 'Photos', bindings, async () => {});
  assert.match(bindings.place, /^[A-Za-z]+$/); assert.equal(bindings.place, 'oxvpPlaceA');
});
test('legacy dashed form IDs migrate without changing fields and bindings follow', async () => {
  const { app, forms } = connectorFixture(); const bindings = emptyBindings();
  const old = { yandex: 'oxvp-yandex-link', google: 'oxvp-google-link', batch: 'oxvp-batch-links', place: 'oxvp-place' };
  for (const role of FORM_ROLES) { forms.push({ ...formDefinition(role, 'Photos'), name: old[role], folder: 'Dedicated' }); bindings[role] = old[role]; }
  forms.push({ ...formDefinition('place', 'Photos'), name: 'visited-place', folder: 'Legacy' });
  const fields = forms.map(form => JSON.stringify(form.fields));
  await migrateFormNames(app, bindings, async () => {});
  assert.equal(forms.length, 5); assert.ok(forms.slice(0, 4).every(form => /^[A-Za-z]+$/.test(form.name)));
  assert.deepEqual(forms.map(form => JSON.stringify(form.fields)), fields);
  assert.equal(bindings.place, 'oxvpPlace'); assert.ok(forms.some(form => form.name === 'visited-place'));
  await migrateFormNames(app, bindings, async () => {}); assert.equal(forms.length, 5);
});
test('catalog Forms 0.2.4 compatibility: auto-create, move and rename preserve unrelated data', async () => {
  const unrelated = { ...formDefinition('place', 'Images'), name: 'myForm', folder: 'Mine', template: 'Keep my template' };
  const state = { forms: [unrelated] as FormDefinition[], folders: ['Empty', 'Mine'] };
  let refreshed = 0;
  const readApi = { openForm: async () => ({ ok: false, getData: () => ({}) }), listForms: () => state.forms.map(form => form.name), getForm: (name: string) => state.forms.find(form => form.name === name) };
  const plugin = { manifest: { version: '0.2.4' }, settings: state, updateSettings: async (patch: typeof state) => { state.forms = patch.forms; state.folders = patch.folders; }, refreshCommands: () => { refreshed++; } };
  const api = forms024Api(plugin, readApi); assert.equal(forms024Api(plugin, readApi), api);
  const app = Object.assign(new MockApp(), { plugins: { plugins: { 'oxill-forms': { ...plugin, api: readApi } } } });
  const bindings = emptyBindings(); await ensureSavedForms(app as unknown as App, 'Places', 'Images', bindings, async () => {});
  assert.equal(state.forms.length, 5); assert.equal(state.forms[0], unrelated);
  await api.moveForm?.(bindings.place, 'Travel'); await api.renameForm?.(bindings.place, 'placeDetails');
  assert.equal(api.getForm?.('placeDetails')?.folder, 'Travel'); assert.equal(state.forms[0], unrelated);
  assert.ok(state.folders.includes('Empty')); assert.equal(refreshed, 6);
});
test('catalog Forms bridge rolls back failed writes and queue remains usable', async () => {
  let forms: FormDefinition[] = []; let fail = true;
  const readApi = { openForm: async () => ({ ok: false, getData: () => ({}) }), listForms: () => forms.map(form => form.name), getForm: (name: string) => forms.find(form => form.name === name) };
  const plugin = { manifest: { version: '0.2.4' }, settings: { folders: [] }, refreshCommands: () => {}, updateSettings: async (patch: { forms: FormDefinition[] }) => { forms = patch.forms; if (fail) { fail = false; throw new Error('disk'); } } };
  const api = forms024Api(plugin, readApi);
  await assert.rejects(() => api.createForm!(formDefinition('place', 'Images')), /disk/); assert.equal(forms.length, 0);
  await api.createForm!(formDefinition('place', 'Images')); assert.equal(forms.length, 1);
});
test('Forms reinstall restores generated forms but not missing custom selections', async () => {
  const { app, forms } = connectorFixture(); const bindings = { yandex: 'oxvpYandexLink', google: 'oxvpGoogleLink', batch: 'oxvpBatchLinks', place: 'oxvpPlace' };
  await ensureSavedForms(app, 'Places', 'Photos', bindings, async () => {});
  assert.equal(forms.length, 4); assert.ok(forms.every(form => form.folder === 'Places'));
  await ensureSavedForms(app, 'Places', 'Photos', bindings, async () => {}); assert.equal(forms.length, 4);
});
test('quick status toggle changes only place_status and retains personal text, photos and visit date', async () => {
  const { app, store } = storeFixture();
  const place = await store.create({ ...draft(), status: 'wish', visitedOn: '2026-10-12', personalNotes: 'Keep my personal notes.' });
  const raw = app.vault.contents.get(place.path)!;
  app.vault.contents.set(place.path, raw.replace('oxill_place: true', 'oxill_place: true\ncustom_property: keep'));
  const before = splitNote(app.vault.contents.get(place.path)!);
  assert.equal((await store.toggleStatus(place.path)).status, 'visited');
  const after = splitNote(app.vault.contents.get(place.path)!);
  assert.deepEqual(after.fm, { ...before.fm, place_status: 'visited' }); assert.equal(after.body, before.body);
  assert.equal((await store.toggleStatus(place.path)).status, 'wish');
  assert.deepEqual(splitNote(app.vault.contents.get(place.path)!).fm, before.fm);
});
test('quick status toggle refuses invalid notes without writing them', async () => {
  const { app, store } = storeFixture(); const raw = '---\noxill_place: true\ncoordinates: [broken, 0]\n---\nMy text';
  await app.vault.create('Places/broken.md', raw);
  await assert.rejects(() => store.toggleStatus('Places/broken.md'), /changedError/);
  assert.equal(app.vault.contents.get('Places/broken.md'), raw);
  await assert.rejects(() => store.toggleStatus('Places/missing.md'), /changedError/);
});

import { importLanguage, setLanguage } from '../src/i18n';
import { googleLanguageUrl } from '../src/integrations/google';
import { yandexLanguageUrl } from '../src/integrations/yandex';
test('import locale follows explicit UI language and auto without rewriting inputs', () => {
  setLanguage('en'); assert.equal(importLanguage(), 'en'); setLanguage('ru'); assert.equal(importLanguage(), 'ru');
  setLanguage('auto'); assert.equal(importLanguage(), 'ru');
  setMockLanguage('en-GB'); assert.equal(importLanguage(), 'en'); setMockLanguage('de'); assert.equal(importLanguage(), 'en'); setMockLanguage('ru-RU'); assert.equal(importLanguage(), 'ru'); setMockLanguage('ru');
});
test('provider request locale replaces conflicting query and preserves place identity', () => {
 const input='https://www.google.com/maps/place/Park/?ftid=0x1:0x2&hl=ru';
 const url=new URL(googleLanguageUrl(input,'en')); assert.equal(url.searchParams.get('hl'),'en'); assert.equal(url.searchParams.get('ftid'),'0x1:0x2'); assert.equal(url.searchParams.getAll('hl').length,1);
 const y=new URL(yandexLanguageUrl('https://yandex.ru/maps/org/park/123/?lang=ru_RU','en')); assert.equal(y.hostname,'yandex.com');assert.equal(y.searchParams.get('lang'),'en_US');assert.equal(y.pathname,'/maps/org/park/123/');
 assert.equal(new URL(yandexLanguageUrl(y.href,'ru')).hostname,'yandex.ru');
});

import { setMockLanguage, setRequestHandler } from './obsidian-mock';
import { importGoogle } from '../src/integrations/google';
test('short Google redirects are reopened in the selected locale on every request', async () => {
 const fixture=JSON.parse(readFileSync('tests/fixtures/google-british-museum.json','utf8')); const calls: { url: string; headers?: Record<string,string> }[]=[];
 const oldWindow=globalThis.window; globalThis.window={setTimeout,clearTimeout} as unknown as Window & typeof globalThis;
 setLanguage('en'); setRequestHandler(async request=>{calls.push(request); const text=request.url.includes('/preview/place')?fixture.details:fixture.html;return {status:200,text,arrayBuffer:new ArrayBuffer(text.length)};});
 try { const place=await importGoogle(fixture.url);assert.equal(calls.length,3); assert.ok(calls[1]!.url.includes('hl=en'));assert.ok(calls[1]!.url.includes('!16zL20vMDFoYjM')); assert.ok(decodeURIComponent(calls[1]!.url).includes('0x48761b323093d307:0x2fb199016d5642a7')); assert.equal(new URL(calls[2]!.url).searchParams.get('hl'),'en');assert.ok(calls.every(call=>call.headers?.['Accept-Language']?.startsWith('en')));assert.equal(place.latitude,51.5194133); }finally{setRequestHandler(undefined);setLanguage('auto');globalThis.window=oldWindow;}
});

test('localized Google import keeps missing provider fields empty and never invents text', async () => {
 const fixture=JSON.parse(readFileSync('tests/fixtures/google-british-museum.json','utf8')); const oldWindow=globalThis.window;globalThis.window={setTimeout,clearTimeout} as unknown as Window & typeof globalThis;
 setLanguage('en'); setRequestHandler(async request=>{const text=request.url.includes('/preview/place')?'not-json':fixture.html;return {status:200,text,arrayBuffer:new ArrayBuffer(text.length)}});
 try{const place=await importGoogle(fixture.url);assert.equal(place.description,'');assert.equal(place.category,'');assert.equal(place.address,'');assert.equal(place.latitude,51.5194133)}finally{setRequestHandler(undefined);setLanguage('auto');globalThis.window=oldWindow}
});

test('index reads only changed places and ignores unrelated changes', async () => {
 const app=new MockApp();let reads=0;const original=app.vault.cachedRead.bind(app.vault);app.vault.cachedRead=async file=>{reads++;return original(file)};
 for(let i=0;i<100;i++)await app.vault.create('Places/'+i+'.md','---\n'+stringify(frontmatterFor({...draft(),name:'Place '+i}))+'---\nDemo');
 const store=new PlaceStore(app as unknown as App,()=> 'Places');assert.equal((await store.list()).places.length,100);assert.equal(reads,100);
 assert.equal(store.invalidate('Other/note.md'),false);await store.list();assert.equal(reads,100);
 store.invalidate('Places/1.md');await store.list();assert.equal(reads,101);
 assert.equal(store.invalidate('Archive/1.md','Places/1.md'),true);app.vault.files.delete('Places/1.md');assert.equal((await store.list()).places.length,99);
 assert.equal(store.invalidate('Elsewhere','Places'),true);
});
test('cancelled form initialization stops after an in-flight create and does not persist bindings', async () => {
 const {app,forms}=connectorFixture();const bindings=emptyBindings();let active=true,writes=0;
 const registry=app as unknown as {plugins:{plugins:Record<string,{api:{createForm:(form:FormDefinition)=>Promise<void>}}>}};
 registry.plugins.plugins['oxill-forms']!.api.createForm=async form=>{forms.push(form);active=false};
 await ensureSavedForms(app,'Dedicated','Photos',bindings,async()=>{writes++},()=>active);assert.equal(forms.length,1);assert.equal(writes,0);assert.deepEqual(bindings,emptyBindings());
});

test('index traverses only the configured subtree and stops cancelled reads between batches', async () => {
 const app=new MockApp();await app.vault.createFolder('Places');await app.vault.createFolder('Places/Sub');
 for(let i=0;i<45;i++)await app.vault.create('Places/Sub/'+i+'.md','---\n'+stringify(frontmatterFor({...draft(),name:'Place '+i}))+'---\n');
 app.vault.getMarkdownFiles=()=>{throw Error('Global vault scan must not run')};let reads=0;const read=app.vault.cachedRead.bind(app.vault);app.vault.cachedRead=async file=>{reads++;return read(file)};
 const store=new PlaceStore(app as unknown as App,()=> 'Places');await store.list(()=>reads<20);assert.equal(reads,20);await store.list();assert.equal(reads,45);
});
