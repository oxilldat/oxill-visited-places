import { requestUrl } from 'obsidian';
import { PlaceError, type PlaceDraft } from '../core/place';
import { parseYandexHtml, yandexLink } from '../core/yandex';
export async function importYandex(input: string): Promise<PlaceDraft> {
  const link = yandexLink(input);
  let timer: number | undefined;
  try {
    // requestUrl bypasses browser CORS. It has no abort API: a timed-out request
    // may finish in the background, but its result will never be persisted.
    const response = await Promise.race([
      requestUrl({ url: link.url, method: 'GET', throw: false }),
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
