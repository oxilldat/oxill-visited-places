import { PlaceError } from './place';
import { yandexLink } from './yandex';
import { googleLink } from './google';
export type ImportProvider = 'yandex' | 'google';
export function linkProvider(link: string): ImportProvider {
  try { yandexLink(link); return 'yandex'; } catch { /* Try Google. */ }
  try { googleLink(link); return 'google'; } catch { throw new PlaceError('importLinkError'); }
}
export function importLinks(input: string): string[] {
  const lines = [...new Set(input.split(/\r?\n/).map(line => line.trim()).filter(Boolean))];
  if (!lines.length || lines.length > 25) throw new PlaceError('batchSizeError');
  for (const line of lines) linkProvider(line);
  return lines;
}
