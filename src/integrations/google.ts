import { requestUrl } from 'obsidian';
import { PlaceError, type PlaceDraft } from '../core/place';
import { googleLink, googleResource, parseGoogleHtml } from '../core/google';
async function load(url: string): Promise<string> {
  let timer: number | undefined;
  try {
    const response = await Promise.race([requestUrl({ url, method: 'GET', throw: false }), new Promise<never>((_, reject) => { timer = window.setTimeout(() => reject(new PlaceError('timeoutError')), 20000); })]);
    if (response.status === 403 || response.status === 429) throw new PlaceError('googleBlockedError');
    if (response.status !== 200) throw new PlaceError('networkError');
    if (response.arrayBuffer.byteLength > 8_000_000) throw new PlaceError('sizeError');
    return response.text;
  } catch (error) { if (error instanceof PlaceError) throw error; throw new PlaceError('networkError'); }
  finally { if (timer !== undefined) window.clearTimeout(timer); }
}
export async function importGoogle(input: string): Promise<PlaceDraft> {
  const url = googleLink(input); const html = await load(url); const resource = googleResource(html);
  let details = '';
  if (resource) {
    try { details = await load(resource); }
    catch (error) { if (error instanceof PlaceError && (error.code === 'googleBlockedError' || error.code === 'sizeError')) throw error; }
  }
  return parseGoogleHtml(html, url, details);
}
