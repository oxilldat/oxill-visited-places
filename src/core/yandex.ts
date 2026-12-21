import { PlaceError, safePhoto, validCoordinates, type PlaceDraft } from './place';
const HOSTS = new Set(['yandex.ru', 'yandex.com', 'yandex.by', 'yandex.kz', 'yandex.uz', 'yandex.com.tr']);
export function yandexLink(input: string): { url: string; id: string } {
  let url: URL;
  try { url = new URL(input.trim()); } catch { throw new PlaceError('linkError'); }
  if (url.protocol !== 'https:' || !HOSTS.has(url.hostname) || url.port || url.username || url.password) throw new PlaceError('linkError');
  const org = url.pathname.match(/^\/maps\/(?:[a-z]{2}\/)?org\/[^/]+\/(\d+)\/?(?:gallery\/)?$/);
  const short = /^\/maps\/-\/[a-zA-Z0-9_-]+\/?$/.test(url.pathname);
  if (!org && !short) throw new PlaceError('linkError');
  url.hash = '';
  url.search = '';
  return { url: url.href, id: org?.[1] ?? '' };
}
export function decodeHtml(value: string): string {
  return value.replace(/&(?:amp|quot|apos|lt|gt|nbsp|#39|#\d+|#x[0-9a-f]+);/gi, entity => {
    const names: Record<string, string> = { '&amp;': '&', '&quot;': '"', '&apos;': "'", '&#39;': "'", '&lt;': '<', '&gt;': '>', '&nbsp;': ' ' };
    const named = names[entity.toLowerCase()]; if (named !== undefined) return named;
    const number = entity.toLowerCase().startsWith('&#x') ? parseInt(entity.slice(3, -1), 16) : Number(entity.slice(2, -1));
    return Number.isInteger(number) && number > 0 && number <= 0x10ffff ? String.fromCodePoint(number) : '';
  });
}
function attr(tag: string, name: string): string {
  return decodeHtml(tag.match(new RegExp(`\\b${name}\\s*=\\s*["']([^"']*)["']`, 'i'))?.[1] ?? '');
}
function plain(value: string): string { return decodeHtml(value.replace(/<[^>]*>/g, '')).trim(); }
export function parseYandexHtml(html: string, source: string): PlaceDraft {
  const link = yandexLink(source);
  if (html.length > 4_000_000) throw new PlaceError('sizeError');
  const title = plain(html.match(/<title\b[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '');
  if (/captcha|робот|подтвердите|just a moment|access denied/i.test(title)) throw new PlaceError('blockedError');
  const elements = [...html.matchAll(/<[^>]+\bdata-coordinates=["'][^"']+["'][^>]*>/gi)].map(m => m[0]);
  const target = elements.find(e => /^\d+$/.test(attr(e, 'data-id')) && (!link.id || attr(e, 'data-id') === link.id));
  if (!target) throw new PlaceError('parseError');
  const id = attr(target, 'data-id');
  const pair = attr(target, 'data-coordinates').split(',');
  const longitude = Number(pair[0]), latitude = Number(pair[1]);
  if (pair.length !== 2 || pair.some(v => !v.trim()) || !validCoordinates(latitude, longitude)) throw new PlaceError('coordinateError');
  const name = plain(html.match(/<h1\b[^>]*>([\s\S]*?)<\/h1>/i)?.[1] ?? '');
  if (!name) throw new PlaceError('parseError');
  const address = plain(html.match(/<a\b[^>]*class=["'][^"']*business-contacts-view__address-link[^"']*["'][^>]*>([\s\S]*?)<\/a>/i)?.[1] ?? '');
  const description = plain(html.match(/<div\b[^>]*class=["'][^"']*business-story-entry-view__description[^"']*["'][^>]*>([\s\S]*?)<\/div>/i)?.[1] ?? '');
  const photos: string[] = [];
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    if (attr(match[0], 'property') === 'og:image') { const image = safePhoto(attr(match[0], 'content')); if (image) photos.push(image); }
  }
  // Only parse JSON embedded in the response. Never execute remote scripts.
  const collect = (value: unknown, depth = 0): void => {
    if (!value || typeof value !== 'object' || depth > 30) return;
    const object = value as Record<string, unknown>;
    if (String(object.id) === id && object.photos && typeof object.photos === 'object') {
      const items = (object.photos as { items?: unknown }).items;
      if (Array.isArray(items)) for (const item of items.slice(0, 10)) {
        const template: unknown = item && typeof item === 'object' ? (item as Record<string, unknown>).urlTemplate : undefined;
        if (typeof template === 'string') { const photo = safePhoto(template.replace('%s', 'XXL_height')); if (photo) photos.push(photo); }
      }
    }
    for (const child of Object.values(object)) collect(child, depth + 1);
  };
  for (const match of html.matchAll(/<script\b[^>]*type=["']application\/json["'][^>]*>([\s\S]*?)<\/script>/gi)) {
    try { collect(JSON.parse(match[1] ?? '')); } catch { /* Optional gallery data; a cover is sufficient. */ }
  }
  // Deduplicate different sizes of the same photo, preferring the larger gallery size.
  const images = new Map<string, string>();
  for (const photo of photos) images.set(photo.slice(0, photo.lastIndexOf('/')), photo);
  let canonical = link.id ? link.url : `https://yandex.ru/maps/org/place/${id}/`;
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) {
    if (attr(match[0], 'property') === 'og:url') {
      try { const candidate = yandexLink(attr(match[0], 'content')); if (candidate.id === id) canonical = candidate.url; } catch { /* Keep the validated source. */ }
    }
  }
  return { provider: 'yandex', name, address, description, latitude, longitude, sourceUrl: canonical, yandexId: id,
    photos: [...images.values()].slice(0, 10), status: 'wish', category: '', visitedOn: '', personalNotes: '' };
}
