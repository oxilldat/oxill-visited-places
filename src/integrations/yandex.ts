import { requestUrl } from 'obsidian';
import { PlaceError, type PlaceDraft } from '../core/place';
import { parseYandexHtml, yandexLink } from '../core/yandex';
import { importLanguage } from '../i18n';
export function yandexLanguageUrl(input: string, language: 'en' | 'ru'): string { const url = new URL(yandexLink(input).url); url.hostname = language === 'en' ? 'yandex.com' : 'yandex.ru'; url.searchParams.set('lang', language === 'en' ? 'en_US' : 'ru_RU'); return url.href; }
export async function importYandex(input: string): Promise<PlaceDraft> {
  const language = importLanguage();
  const link = { ...yandexLink(input), url: yandexLanguageUrl(input, language) };
  let timer: number | undefined;
  try {
    // requestUrl bypasses browser CORS. It has no abort API: a timed-out request
    // may finish in the background, but its result will never be persisted.
    const response = await Promise.race([
      requestUrl({ url: link.url, method: 'GET', headers: { 'Accept-Language': language === 'ru' ? 'ru-RU,ru;q=0.9' : 'en-US,en;q=0.9' }, throw: false }),
      new Promise<never>((_, reject) => { timer = window.setTimeout(() => reject(new PlaceError('timeoutError')), 20000); }),
    ]);
    if (response.status === 403 || response.status === 429) throw new PlaceError('blockedError');
    if (response.status !== 200) throw new PlaceError('networkError');
    if (response.arrayBuffer.byteLength > 8_000_000) throw new PlaceError('sizeError');
    return parseYandexHtml(response.text, link.url);
  } catch (error) {
    if (error instanceof PlaceError) throw error;
    throw new PlaceError('networkError');
  } finally { if (timer !== undefined) window.clearTimeout(timer); }
}
