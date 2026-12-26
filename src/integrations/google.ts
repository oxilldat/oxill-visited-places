import { requestUrl } from 'obsidian';
import { PlaceError, type PlaceDraft } from '../core/place';
import { googleLink, googleResource, parseGoogleHtml } from '../core/google';
import { importLanguage } from '../i18n';
export function googleLanguageUrl(input: string, language: 'en' | 'ru'): string { const url = new URL(googleLink(input)); url.searchParams.set('hl', language); return url.href; }
async function load(url: string, language: 'en' | 'ru'): Promise<string> {
  let timer: number | undefined;
  try {
    const response = await Promise.race([requestUrl({ url, method: 'GET', headers: { 'Accept-Language': language === 'ru' ? 'ru-RU,ru;q=0.9' : 'en-US,en;q=0.9' }, throw: false }), new Promise<never>((_, reject) => { timer = window.setTimeout(() => reject(new PlaceError('timeoutError')), 20000); })]);
    if (response.status === 403 || response.status === 429) throw new PlaceError('googleBlockedError');
    if (response.status !== 200) throw new PlaceError('networkError');
    if (response.arrayBuffer.byteLength > 8_000_000) throw new PlaceError('sizeError');
    return response.text;
  } catch (error) { if (error instanceof PlaceError) throw error; throw new PlaceError('networkError'); }
  finally { if (timer !== undefined) window.clearTimeout(timer); }
}
export async function importGoogle(input: string): Promise<PlaceDraft> {
  const language = importLanguage();
  let url = googleLanguageUrl(input, language);
  let html = await load(url, language);
  if (new URL(url).hostname === 'maps.app.goo.gl' || new URL(url).hostname === 'goo.gl') {
    // Short-link redirects discard hl. Reopen the exact identified place, not a search.
    const resolved = parseGoogleHtml(html, url);
    if (resolved.googleId) { const full = new URL(resolved.sourceUrl); full.search = '';
      const metadata = googleResource(html);
      const entity = metadata ? new URL(metadata).searchParams.get('pb')?.match(/!4z([A-Za-z0-9_-]+)/)?.[1] : undefined;
      full.pathname = `/maps/place/${encodeURIComponent(resolved.name)}/@${resolved.latitude},${resolved.longitude},17z/data=!3m1!4b1!4m6!3m5!1s${encodeURIComponent(resolved.googleId).replace(/%3A/gi, ":")}!8m2!3d${resolved.latitude}!4d${resolved.longitude}${entity ? `!16z${entity}` : ''}`;
      url = googleLanguageUrl(full.href, language); html = await load(url, language); }
  }
  const resource = googleResource(html);
  let details = '';
  if (resource) {
    try { details = await load((() => { const localized = new URL(resource); localized.searchParams.set('hl', language); return localized.href; })(), language); }
    catch (error) { if (error instanceof PlaceError && (error.code === 'googleBlockedError' || error.code === 'sizeError')) throw error; }
  }
  return parseGoogleHtml(html, url, details);
}
