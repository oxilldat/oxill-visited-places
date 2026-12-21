export interface PlaceDraft {
  provider?: 'yandex' | 'google' | 'manual';
  googleId?: string;
  localPhotos?: string[];
  name: string;
  address: string;
  description: string;
  latitude: number;
  longitude: number;
  sourceUrl: string;
  yandexId: string;
  photos: string[];
  status: 'wish' | 'visited';
  category: string;
  visitedOn: string;
  personalNotes: string;
}
export interface Place extends PlaceDraft { path: string }
export type PlaceFilter = 'all' | 'wish' | 'visited';
export class PlaceError extends Error {
  constructor(public readonly code: string) { super(code); }
}
export function validCoordinates(lat: number, lng: number): boolean {
  return Number.isFinite(lat) && Number.isFinite(lng) && lat >= -90 && lat <= 90 && lng >= -180 && lng <= 180;
}
export function safePhoto(value: unknown): string {
  if (typeof value !== 'string') return '';
  try {
    const url = new URL(value);
    const yandex = url.hostname === 'avatars.mds.yandex.net' && url.pathname.startsWith('/get-altay/');
    const google = /^lh[3-6]\.googleusercontent\.com$/.test(url.hostname) && /^\/(?:p|gps-cs-s|grass-cs|iv)\//.test(url.pathname);
    return url.protocol === 'https:' && (yandex || google) && !url.username && !url.password && !url.port ? url.href : '';
  } catch { return ''; }
}
export function localPhoto(value: unknown): string {
  if (typeof value !== 'string') return '';
  const path = value.replace(/^!?\[\[/, '').replace(/\]\]$/, '').split('|')[0]?.replace(/\\/g, '/').trim() ?? '';
  if (!path || path.startsWith('/') || path.includes(':') || path.split('/').some(p => !p || p.startsWith('.')) || !/\.(?:png|jpe?g|webp|gif|avif)$/i.test(path)) return '';
  return path;
}
export function sameSource(a: PlaceDraft, b: PlaceDraft): boolean {
  if (a.googleId && b.googleId) return a.googleId === b.googleId;
  if (a.yandexId && b.yandexId) return a.yandexId === b.yandexId;
  return !!a.sourceUrl && a.sourceUrl === b.sourceUrl;
}
export function randomPlace(places: Place[], random = Math.random): string {
  return places[Math.min(places.length - 1, Math.max(0, Math.floor(random() * places.length)))]?.path ?? '';
}
export function safeFolder(value: string): string {
  const folder = value.trim().replace(/\\/g, '/').replace(/\/+$/, '');
  // Reject control characters in user-supplied filesystem paths.
  // eslint-disable-next-line no-control-regex -- Filesystem validation must reject control characters.
  if (!folder || folder.startsWith('/') || folder.split('/').some(p => !p || p === '.' || p === '..' || p.startsWith('.') || /[<>:"|?*\x00-\x1f]/.test(p))) throw new PlaceError('folderError');
  return folder;
}
export function safeFilename(name: string): string {
  // Strip control characters and filename/link delimiters.
  // eslint-disable-next-line no-control-regex -- Filesystem validation must reject control characters.
  let base = name.replace(/[<>:"/\\|?*\x00-\x1f#[\]^]/g, ' ').replace(/\s+/g, ' ').trim().replace(/[. ]+$/, '').slice(0, 100).trim();
  if (/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(?:\.|$)/i.test(base)) base = `_${base}`;
  return base || 'Place';
}
export function validateDraft(draft: PlaceDraft): PlaceDraft {
  if (!draft.name.trim()) throw new PlaceError('nameError');
  if (!validCoordinates(draft.latitude, draft.longitude)) throw new PlaceError('coordinateError');
  if (draft.visitedOn && !/^\d{4}-\d{2}-\d{2}$/.test(draft.visitedOn)) throw new PlaceError('dateError');
  if (draft.visitedOn) {
    const date = new Date(`${draft.visitedOn}T00:00:00Z`);
    if (!Number.isFinite(date.getTime()) || date.toISOString().slice(0, 10) !== draft.visitedOn) throw new PlaceError('dateError');
  }
  return { ...draft, name: draft.name.trim().slice(0, 300), status: draft.status === 'visited' ? 'visited' : 'wish', photos: [...new Set(draft.photos.map(safePhoto).filter(Boolean))].slice(0, 10), localPhotos: [...new Set((draft.localPhotos ?? []).map(localPhoto).filter(Boolean))].slice(0, 30) };
}
export function fromFrontmatter(path: string, fm: Record<string, unknown> | undefined): Place | null {
  if (fm?.oxill_place !== true) return null;
  const pair = Array.isArray(fm.coordinates) ? fm.coordinates : typeof fm.coordinates === 'string' ? fm.coordinates.split(',') : [];
  if (pair.length !== 2 || pair.some(v => (typeof v !== 'string' && typeof v !== 'number') || String(v).trim() === '')) return null;
  const latitude = Number(pair[0]), longitude = Number(pair[1]);
  if (!validCoordinates(latitude, longitude)) return null;
  const string = (key: string) => typeof fm[key] === 'string' ? fm[key] : '';
  return {
    path, name: string('place_name') || path.split('/').pop()?.replace(/\.md$/i, '') || 'Place',
    address: string('address'), description: string('place_description'), latitude, longitude,
    sourceUrl: string('source_url') || string('google_url') || string('yandex_url'), yandexId: typeof fm.yandex_id === 'number' ? String(fm.yandex_id) : string('yandex_id'), googleId: string('google_id'),
    provider: fm.place_source === 'google' || string('google_url') ? 'google' : string('yandex_url') ? 'yandex' : 'manual',
    localPhotos: Array.isArray(fm.place_local_photos) ? fm.place_local_photos.map(localPhoto).filter(Boolean).slice(0, 30) : [],
    photos: Array.isArray(fm.place_photos) ? fm.place_photos.map(safePhoto).filter(Boolean).slice(0, 10) : [],
    status: fm.place_status === 'visited' ? 'visited' : 'wish', category: string('place_category'),
    visitedOn: string('visited_on'), personalNotes: '',
  };
}
export function frontmatterFor(draft: PlaceDraft): Record<string, unknown> {
  return { oxill_place: true, type: 'place', place_name: draft.name,
    coordinates: [String(draft.latitude), String(draft.longitude)], place_status: draft.status,
    place_category: draft.category, address: draft.address, place_description: draft.description,
    yandex_id: draft.yandexId, yandex_url: draft.yandexId ? draft.sourceUrl : '', google_id: draft.googleId ?? '', google_url: draft.provider === 'google' ? draft.sourceUrl : '',
    place_source: draft.provider ?? (draft.yandexId ? 'yandex' : 'manual'), source_url: draft.sourceUrl,
    place_photos: draft.photos, place_local_photos: draft.localPhotos ?? [],
    cover: draft.localPhotos?.[0] ? `[[${draft.localPhotos[0]}]]` : draft.photos[0] ?? '', visited_on: draft.visitedOn, icon: 'map-pin' };
}
export function matchesPlace(place: Place, filter: PlaceFilter, query: string): boolean {
  return (filter === 'all' || place.status === filter) && `${place.name} ${place.address} ${place.category}`.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase());
}
