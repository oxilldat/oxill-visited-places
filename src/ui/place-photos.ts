import { TFile, type App } from 'obsidian';
import { localPhoto, safePhoto, type Place } from '../core/place';
export function placePhotos(app: App, place: Place, remote: boolean): { src: string; local: boolean; path: string }[] {
  const photos: { src: string; local: boolean; path: string }[] = [];
  for (const candidate of place.localPhotos ?? []) {
    const path = localPhoto(candidate); const file = path ? app.vault.getAbstractFileByPath(path) : null;
    if (file instanceof TFile) photos.push({ src: app.vault.getResourcePath(file), local: true, path });
  }
  if (remote) for (const photo of place.photos.map(safePhoto).filter(Boolean)) photos.push({ src: photo, local: false, path: photo });
  return photos;
}
