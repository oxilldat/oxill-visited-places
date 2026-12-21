import type { App } from 'obsidian';
import { PlaceError, localPhoto, validateDraft, type PlaceDraft } from '../core/place';
import { importLinks, type ImportProvider } from '../core/import-links';
import { t } from '../i18n';
type Values = Record<string, string | number | boolean | string[]>;
interface Field {
  name: string; label: string; required?: boolean; description?: string;
  input: { type: 'text' | 'textarea' | 'number' | 'date' } | { type: 'image'; folder: string } | { type: 'select'; source: 'fixed'; options: { value: string; label: string }[] };
  rules?: { min?: number; max?: number; maxLength?: number };
}
interface FormsApi {
  openForm(definition: { name: string; title: string; version: number; fields: Field[] }, options?: { values: Values }): Promise<{ ok: boolean; getData(): Values }>;
}
// Obsidian has no public plugin-discovery API. Keep the registry access isolated.
export function formsApi(app: App): FormsApi {
  const registry = (app as App & { plugins?: { plugins?: Record<string, { api?: FormsApi }> } }).plugins;
  const api = registry?.plugins?.['oxill-forms']?.api;
  if (!api || typeof api.openForm !== 'function') throw new PlaceError('formsError');
  return api;
}
export async function askLink(app: App, provider: ImportProvider): Promise<string | null> {
  const result = await formsApi(app).openForm({ name: 'oxvp-import-link', version: 1, title: t('Добавить место', 'Add a place'), fields: [{
    name: 'url', label: provider === 'yandex' ? t('Ссылка Яндекс Карт', 'Yandex Maps link') : t('Ссылка Google Maps', 'Google Maps link'), required: true,
    description: t('Данные загрузятся с сайта карт. Перед сохранением вы сможете их проверить.', 'Place data will load from the map website. Review it before saving.'),
    input: { type: 'text' }, rules: { maxLength: 2000 },
  }] });
  return result.ok ? String(result.getData().url ?? '') : null;
}
export async function askBatch(app: App): Promise<string[] | null> {
  const result = await formsApi(app).openForm({ name: 'oxvp-import-batch', version: 1, title: t('Импорт нескольких мест', 'Import multiple places'), fields: [{ name: 'links', label: t('Ссылки — по одной в строке', 'Links — one per line'), required: true,
    description: t('До 25 ссылок Яндекс Карт и Google Maps. Каждое место подтверждается отдельно; отмена формы останавливает оставшийся импорт.', 'Up to 25 Yandex Maps and Google Maps links. Review each place separately; cancelling a form stops the remaining import.'), input: { type: 'textarea' }, rules: { maxLength: 30000 } }] });
  return result.ok ? importLinks(String(result.getData().links ?? '')) : null;
}
export async function askPlace(app: App, draft: PlaceDraft, edit = false, photoFolder = 'Places/Photos'): Promise<PlaceDraft | null> {
  const fields: Field[] = [
    { name: 'name', label: t('Название', 'Name'), required: true, input: { type: 'text' }, rules: { maxLength: 300 } },
    { name: 'status', label: t('Статус', 'Status'), input: { type: 'select', source: 'fixed', options: [
      { value: 'wish', label: t('Хочу посетить', 'Want to visit') }, { value: 'visited', label: t('Посещено', 'Visited') },
    ] } },
    { name: 'address', label: t('Адрес', 'Address'), input: { type: 'text' }, rules: { maxLength: 1000 } },
    { name: 'category', label: t('Категория', 'Category'), input: { type: 'text' }, rules: { maxLength: 100 } },
    { name: 'latitude', label: t('Широта', 'Latitude'), required: true, input: { type: 'number' }, rules: { min: -90, max: 90 } },
    { name: 'longitude', label: t('Долгота', 'Longitude'), required: true, input: { type: 'number' }, rules: { min: -180, max: 180 } },
    { name: 'description', label: t('Описание места', 'Place description'), input: { type: 'textarea' }, rules: { maxLength: 16000 } },
    { name: 'visitedOn', label: t('Дата посещения', 'Visit date'), input: { type: 'date' } },
    { name: 'personalNotes', label: t('Мои записи', 'My notes'), input: { type: 'textarea' } },
    { name: 'ownPhoto', label: t('Своя фотография', 'Your photo'), description: t('Необязательно. Сохраняется в хранилище.', 'Optional. Saved in your vault.'), input: { type: 'image', folder: photoFolder } },
  ];
  const values: Values = { name: draft.name, status: draft.status, address: draft.address, category: draft.category,
    latitude: draft.latitude, longitude: draft.longitude, description: draft.description, visitedOn: draft.visitedOn, personalNotes: draft.personalNotes };
  const result = await formsApi(app).openForm({ name: 'oxvp-place', version: 1, title: edit ? t('Изменить место', 'Edit place') : t('Сохранить место', 'Save place'), fields }, { values });
  if (!result.ok) return null;
  const data = result.getData();
  const str = (key: string) => typeof data[key] === 'string' ? data[key] : '';
  const numeric = (key: string) => typeof data[key] === 'number' ? data[key] : str(key).trim() ? Number(str(key)) : NaN;
  const ownPhoto = str('ownPhoto');
  if (ownPhoto && !localPhoto(ownPhoto)) throw new PlaceError('photoError');
  return validateDraft({ ...draft, localPhotos: ownPhoto ? [localPhoto(ownPhoto), ...(draft.localPhotos ?? [])] : draft.localPhotos, name: str('name'), address: str('address'), description: str('description'), category: str('category'),
    latitude: numeric('latitude'), longitude: numeric('longitude'), status: data.status === 'visited' ? 'visited' : 'wish',
    visitedOn: str('visitedOn'), personalNotes: str('personalNotes') });
}
