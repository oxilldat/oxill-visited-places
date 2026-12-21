import { App, TFolder, requestUrl } from 'obsidian';
import { PlaceError, safeFolder, safeFilename, safePhoto, type Place } from '../core/place';
export function imageExtension(bytes: Uint8Array): 'jpg' | 'png' | 'webp' | 'gif' | null {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'jpg';
  if ([137, 80, 78, 71, 13, 10, 26, 10].every((v, i) => bytes[i] === v)) return 'png';
  const prefix = String.fromCharCode(...bytes.slice(0, 12));
  if (prefix.startsWith('RIFF') && prefix.slice(8) === 'WEBP') return 'webp';
  if (prefix.startsWith('GIF87a') || prefix.startsWith('GIF89a')) return 'gif';
  return null;
}
export async function saveRemotePhoto(app: App, place: Place, remote: string, folderValue: string): Promise<string> {
  const url = safePhoto(remote); if (!url) throw new PlaceError('photoError');
  let timer: number | undefined;
  try {
    const response = await Promise.race([requestUrl({ url, throw: false }), new Promise<never>((_, reject) => { timer = window.setTimeout(() => reject(new PlaceError('timeoutError')), 20000); })]);
    if (response.status !== 200 || response.arrayBuffer.byteLength > 15_000_000) throw new PlaceError('photoError');
    const extension = imageExtension(new Uint8Array(response.arrayBuffer)); if (!extension) throw new PlaceError('photoError');
    const folder = safeFolder(folderValue); let current = '';
    for (const part of folder.split('/')) {
      current = current ? `${current}/${part}` : part; const existing = app.vault.getAbstractFileByPath(current);
      if (existing && !(existing instanceof TFolder)) throw new PlaceError('folderError');
      if (!existing) await app.vault.createFolder(current);
    }
    const stem = safeFilename(place.name);
    for (let n = 1; n <= 1000; n++) {
      const path = `${folder}/${stem}-${n}.${extension}`;
      if (!app.vault.getAbstractFileByPath(path)) { await app.vault.createBinary(path, response.arrayBuffer); return path; }
    }
    throw new PlaceError('photoError');
  } finally { if (timer !== undefined) window.clearTimeout(timer); }
}
