import { App, TFile, TFolder, getFrontMatterInfo, parseYaml, stringifyYaml, normalizePath } from 'obsidian';
import { PlaceError, frontmatterFor, fromFrontmatter, localPhoto, sameSource, safeFilename, safeFolder, validateDraft, type Place, type PlaceDraft } from './core/place';
export function splitNote(raw: string): { fm: Record<string, unknown>; body: string } {
  const info = getFrontMatterInfo(raw);
  if (!info.exists) return { fm: {}, body: raw };
  const value: unknown = parseYaml(info.frontmatter);
  if (!value || typeof value !== 'object' || Array.isArray(value)) throw new Error('Invalid frontmatter');
  return { fm: value as Record<string, unknown>, body: raw.slice(info.contentStart) };
}
export class PlaceStore {
  constructor(private app: App, private folder: () => string) {}
  private async ensureFolder(): Promise<string> {
    const folder = safeFolder(this.folder());
    let current = '';
    for (const part of folder.split('/')) {
      current = current ? `${current}/${part}` : part;
      const existing = this.app.vault.getAbstractFileByPath(current);
      if (existing && !(existing instanceof TFolder)) throw new PlaceError('folderError');
      if (!existing) await this.app.vault.createFolder(current);
    }
    return folder;
  }
  private files(): TFile[] {
    const folder = safeFolder(this.folder());
    return this.app.vault.getMarkdownFiles().filter(file => file.path.startsWith(`${folder}/`));
  }
  async list(): Promise<{ places: Place[]; invalid: number }> {
    const files = this.files(); const places: Place[] = []; let invalid = 0;
    // Bounded batches avoid opening the entire vault at once.
    for (let offset = 0; offset < files.length; offset += 20) {
      await Promise.all(files.slice(offset, offset + 20).map(async file => {
        try {
          const note = splitNote(await this.app.vault.cachedRead(file));
          const place = fromFrontmatter(file.path, note.fm);
          if (place) { place.personalNotes = note.body; places.push(place); }
          else if (note.fm.oxill_place === true) invalid++;
        } catch { invalid++; }
      }));
    }
    return { places: places.sort((a, b) => a.name.localeCompare(b.name)), invalid };
  }
  async create(input: PlaceDraft): Promise<Place> {
    const draft = validateDraft(input);
    if (draft.sourceUrl && (await this.list()).places.some(place => sameSource(place, draft))) throw new PlaceError('duplicateError');
    const folder = await this.ensureFolder();
    const base = safeFilename(draft.name);
    for (let index = 0; index < 1000; index++) {
      const path = normalizePath(`${folder}/${base}${index ? ` (${index + 1})` : ''}.md`);
      if (this.app.vault.getAbstractFileByPath(path)) continue;
      const body = draft.personalNotes ? `${draft.personalNotes.trim()}\n` : '';
      await this.app.vault.create(path, `---\n${stringifyYaml(frontmatterFor(draft))}---\n\n${body}`);
      return this.read(path);
    }
    throw new Error('No available filename');
  }
  async update(original: Place, input: PlaceDraft): Promise<Place> {
    const draft = validateDraft(input);
    const file = this.app.vault.getAbstractFileByPath(original.path);
    if (!(file instanceof TFile)) throw new Error('Missing file');
    // Read before opening the edit form in the caller; compare all owned fields
    // and body at commit time, so external edits aren't silently overwritten.
    await this.app.vault.process(file, raw => {
      const note = splitNote(raw);
      const current = fromFrontmatter(file.path, note.fm);
      if (!current) throw new PlaceError('changedError');
      const currentFields = frontmatterFor(current), originalFields = frontmatterFor(original);
      if (JSON.stringify(currentFields) !== JSON.stringify(originalFields) || note.body !== original.personalNotes) throw new PlaceError('changedError');
      const merged = { ...note.fm, ...frontmatterFor(draft) };
      return `---\n${stringifyYaml(merged)}---\n${draft.personalNotes}`;
    });
    return { ...draft, path: file.path };
  }
  async read(path: string): Promise<Place> {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile)) throw new Error('Missing file');
    const note = splitNote(await this.app.vault.read(file));
    const place = fromFrontmatter(path, note.fm);
    if (!place) throw new Error('Invalid place');
    return { ...place, personalNotes: note.body };
  }
  async attachPhoto(path: string, attachment: string): Promise<Place> {
    const photo = localPhoto(attachment);
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!photo || !(file instanceof TFile)) throw new PlaceError('photoError');
    await this.app.vault.process(file, raw => {
      const note = splitNote(raw); const current = fromFrontmatter(path, note.fm);
      if (!current) throw new PlaceError('changedError');
      const local = [...new Set([photo, ...(current.localPhotos ?? [])])].slice(0, 30);
      return `---\n${stringifyYaml({ ...note.fm, place_local_photos: local, cover: `[[${photo}]]` })}---\n${note.body}`;
    });
    return this.read(path);
  }
  async toggleStatus(path: string): Promise<Place> {
    const file = this.app.vault.getAbstractFileByPath(path);
    if (!(file instanceof TFile)) throw new PlaceError('changedError');
    await this.app.vault.process(file, raw => {
      const note = splitNote(raw); const current = fromFrontmatter(path, note.fm);
      if (!current) throw new PlaceError('changedError');
      const status = current.status === 'visited' ? 'wish' : 'visited';
      return `---\n${stringifyYaml({ ...note.fm, place_status: status })}---\n${note.body}`;
    });
    return this.read(path);
  }
  async createBase(): Promise<TFile> {
    const folder = await this.ensureFolder();
    let path = `${folder}/Places.base`;
    for (let n = 2; this.app.vault.getAbstractFileByPath(path); n++) path = `${folder}/Places ${n}.base`;
    const content = stringifyYaml({
      filters: { and: [`file.inFolder(${JSON.stringify(folder)})`, 'oxill_place == true'] },
      formulas: { 'Status color': 'if(place_status == "visited", "#16a085", "#9271e8")' },
      views: [
        { type: 'map', name: 'Map', coordinates: 'note.coordinates', markerIcon: 'note.icon', markerColor: 'formula.Status color', order: ['file.name', 'note.address', 'note.place_status'] },
        { type: 'table', name: 'Places', order: ['file.name', 'note.place_status', 'note.address', 'note.visited_on'] },
        { type: 'cards', name: 'Photos', image: 'note.cover', order: ['file.name', 'note.place_status', 'note.address'] },
      ],
    });
    return this.app.vault.create(path, content);
  }
}
