import { PlaceError, safePhoto, validCoordinates, type PlaceDraft } from './place';
import { decodeHtml } from './yandex';
const GOOGLE = new Set(['google.com', 'google.ru', 'google.co.uk', 'google.fr', 'google.de', 'google.es', 'google.it', 'google.ca', 'google.com.au', 'google.co.jp', 'google.co.in']);
export function googleLink(input: string): string {
  let url: URL; try { url = new URL(input.trim()); } catch { throw new PlaceError('googleLinkError'); }
  const host = url.hostname.replace(/^(?:www|maps)\./, '');
  const placeRoute = /^\/maps\/place(?:\/|$)/.test(url.pathname);
  const searchRoute = /^\/maps\/search(?:\/|$)/.test(url.pathname) && (!!url.searchParams.get('query_place_id') || /^-?\d+(?:\.\d+)?,\s*-?\d+(?:\.\d+)?$/.test(url.searchParams.get('query') ?? ''));
  const idRoute = url.pathname === '/maps' && (url.searchParams.has('cid') || url.searchParams.has('ftid'));
  const standard = GOOGLE.has(host) && (placeRoute || searchRoute || idRoute);
  const short = url.hostname === 'maps.app.goo.gl' && /^\/[A-Za-z0-9_-]+$/.test(url.pathname) || url.hostname === 'goo.gl' && /^\/maps\/[A-Za-z0-9_-]+$/.test(url.pathname);
  if (url.protocol !== 'https:' || url.username || url.password || url.port || (!standard && !short)) throw new PlaceError('googleLinkError');
  url.hash = ''; return url.href;
}
const attribute = (tag: string, key: string) => decodeHtml(tag.match(new RegExp(`\\b${key}=["']([^"']*)["']`, 'i'))?.[1] ?? '');
export function googleResource(html: string): string {
  for (const match of html.matchAll(/<link\b[^>]*>/gi)) {
    const href = attribute(match[0], 'href');
    if (!href) continue;
    try { const url = new URL(href, 'https://www.google.com');
      if (url.protocol === 'https:' && url.hostname === 'www.google.com' && url.pathname === '/maps/preview/place' && !url.username && !url.password && !url.port && url.href.length < 20000) return url.href;
    } catch { /* Ignore unrelated page links. */ }
  }
  return '';
}
function exactPoint(url: string): [number, number] | null {
  let decoded = url; try { decoded = decodeURIComponent(url); } catch { /* Try the raw URL. */ }
  const match = decoded.match(/!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/);
  if (match) { const lat = Number(match[1]), lng = Number(match[2]); if (validCoordinates(lat, lng)) return [lat, lng]; }
  const parsed = new URL(url);
  const query = parsed.searchParams.get('query') || parsed.searchParams.get('q') || parsed.pathname.match(/\/maps\/(?:place|search)\/([^/]+)/)?.[1] || '';
  const pair = query.match(/^(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/);
  return pair && validCoordinates(Number(pair[1]), Number(pair[2])) ? [Number(pair[1]), Number(pair[2])] : null;
}
export function parseGoogleHtml(html: string, source: string, detailText = ''): PlaceDraft {
  googleLink(source);
  if (html.length > 4_000_000 || detailText.length > 4_000_000) throw new PlaceError('sizeError');
  const title = html.match(/<title[^>]*>([\s\S]*?)<\/title>/i)?.[1] ?? '';
  if (/before you continue|прежде чем|unusual traffic|captcha|access denied/i.test(title) || /<form[^>]+(?:consent\.google|\/sorry\/)/i.test(html)) throw new PlaceError('googleBlockedError');
  const resource = googleResource(html);
  let decoded = source + ' ' + resource; try { decoded = decodeURIComponent(decoded); } catch { /* Preserve original text. */ }
  const id = decoded.match(/!1s(0x[0-9a-f]+:0x[0-9a-f]+)/i)?.[1] ?? new URL(source).searchParams.get('ftid') ?? new URL(source).searchParams.get('query_place_id') ?? '';
  let record: unknown[] | null = null;
  try {
    const raw: unknown = JSON.parse(detailText.trim().replace(/^\)\]\}'\s*/, ''));
    const candidate: unknown = Array.isArray(raw) ? raw[6] : null;
    if (Array.isArray(candidate) && typeof candidate[11] === 'string' && Array.isArray(candidate[9]) && (!id || candidate[10] === id)) record = candidate;
  } catch { /* Some cards return non-JSON data. Fall back only to exact URL points. */ }
  const stringAt = (value: unknown) => typeof value === 'string' ? value : '';
  const nested = (value: unknown, ...indices: number[]): unknown => {
    let result: unknown = value;
    for (const index of indices) { if (!Array.isArray(result)) return undefined; result = (result as unknown[])[index]; }
    return result;
  };
  let point = exactPoint(source) || (resource ? exactPoint(resource) : null);
  const recordPoint = record?.[9];
  if (Array.isArray(recordPoint) && typeof recordPoint[2] === 'number' && typeof recordPoint[3] === 'number' && validCoordinates(recordPoint[2], recordPoint[3])) point = [recordPoint[2], recordPoint[3]];
  if (!point) throw new PlaceError('googlePointError');
  const resourceName = resource ? new URL(resource).searchParams.get('q') ?? '' : '';
  let urlName = ''; try { urlName = decodeURIComponent(new URL(source).pathname.match(/\/maps\/place\/([^/]+)/)?.[1] ?? '').replace(/\+/g, ' '); } catch { /* Form can supply a name. */ }
  const name = stringAt(record?.[11]) || resourceName || (/^[\d, .-]+$/.test(urlName) ? '' : urlName);
  const descriptions = record?.[32];
  const description = stringAt(nested(descriptions, 1, 1)) || stringAt(nested(descriptions, 0, 1));
  const photos: string[] = [];
  // Only collect the selected place's gallery, excluding reviews, avatars and nearby places.
  const gallery = record?.[51];
  if (Array.isArray(gallery) && Array.isArray(gallery[0])) for (const item of gallery[0].slice(0, 10)) {
    const photo = safePhoto(nested(item, 6, 0)); if (photo) photos.push(photo);
  }
  for (const match of html.matchAll(/<meta\b[^>]*>/gi)) if (attribute(match[0], 'property') === 'og:image') { const image = safePhoto(attribute(match[0], 'content')); if (image) photos.push(image); }
  const category = record?.[13];
  const key = stringAt(record?.[10]) || id;
  const sourceUrl = key ? `https://www.google.com/maps/place/?q=${encodeURIComponent(name)}&ftid=${encodeURIComponent(key)}` : source;
  return { provider: 'google', googleId: key, yandexId: '', name, address: stringAt(record?.[39]), description, latitude: point[0], longitude: point[1], sourceUrl,
    photos: [...new Set(photos)].slice(0, 10), category: Array.isArray(category) ? stringAt(category[0]) : '', status: 'wish', visitedOn: '', personalNotes: '' };
}
