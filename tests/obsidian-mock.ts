import { parse, stringify } from 'yaml';
export const parseYaml = parse;
export const stringifyYaml = stringify;
export const normalizePath = (path: string) => path.replace(/\\/g, '/');
let mockLanguage = 'ru';
export const getLanguage = () => mockLanguage;
export function setMockLanguage(value: string): void { mockLanguage = value; }
export let requestHandler: ((request: { url: string; headers?: Record<string, string> }) => Promise<unknown>) | undefined;
export function setRequestHandler(handler: typeof requestHandler): void { requestHandler = handler; }
export const requestUrl = async (request: { url: string; headers?: Record<string, string> }): Promise<unknown> => { if (requestHandler) return requestHandler(request); throw new Error('Network requests are disabled in unit tests'); };
export class TFile { extension = 'md'; constructor(public path: string) {} }
export class TFolder { children: (TFile | TFolder)[] = []; constructor(public path: string) {} }
export function getFrontMatterInfo(raw: string): { exists: boolean; frontmatter: string; contentStart: number } {
  const match = raw.match(/^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/);
  return { exists: !!match, frontmatter: match?.[1] ?? '', contentStart: match?.[0].length ?? 0 };
}
export class MockVault {
  files = new Map<string, TFile | TFolder>();
  contents = new Map<string, string>();
  binaries = new Map<string, ArrayBuffer>();
  getMarkdownFiles(): TFile[] { return [...this.files.values()].filter((f): f is TFile => f instanceof TFile && f.path.endsWith('.md')); }
  getAbstractFileByPath(path: string): TFile | TFolder | null { for (const file of this.files.values()) if (file instanceof TFolder) file.children = [...this.files.values()].filter(child => child.path.startsWith(file.path + '/') && !child.path.slice(file.path.length + 1).includes('/')); return this.files.get(path) ?? null; }
  async createFolder(path: string): Promise<void> { this.files.set(path, new TFolder(path)); }
  async create(path: string, raw: string): Promise<TFile> {
    if (this.files.has(path)) throw new Error('Already exists');
    const file = new TFile(path); this.files.set(path, file); this.contents.set(path, raw); return file;
  }
  async cachedRead(file: TFile): Promise<string> { return this.read(file); }
  async read(file: TFile): Promise<string> { const raw = this.contents.get(file.path); if (raw === undefined) throw new Error('Not found'); return raw; }
  async process(file: TFile, callback: (raw: string) => string): Promise<void> { this.contents.set(file.path, callback(await this.read(file))); }
  async createBinary(path: string, data: ArrayBuffer): Promise<TFile> { const file = new TFile(path); this.files.set(path, file); this.binaries.set(path, data); return file; }
  getResourcePath(file: TFile): string { return `app://local/${file.path}`; }
}
export class App { vault = new MockVault(); }
export const notices: string[] = [];
export class Notice { constructor(message: string) { notices.push(message); } }
export const getIconIds = (): string[] => ['bookmark', 'check'];
export const setIcon = (): void => {};
export class PluginSettingTab {
  updates = 0;
  constructor(public app: unknown, public plugin: unknown) {}
  update(): void { this.updates++; }
}
export class Plugin {
  storedData: unknown = null;
  writes: unknown[] = [];
  tabs: PluginSettingTab[] = [];
  constructor(public app: unknown) {}
  async loadData(): Promise<unknown> { return this.storedData; }
  async saveData(data: unknown): Promise<void> { this.writes.push(structuredClone(data)); }
  addRibbonIcon(): void {}
  commands: { id: string; callback: () => unknown }[] = [];
  addCommand(command: { id: string; callback: () => unknown }): void { this.commands.push(command); }
  addSettingTab(tab: PluginSettingTab): void { this.tabs.push(tab); }
  registerInterval(): void {}
}

export class Modal { open(): void {} close(): void {} }
export class Menu {}
export class Setting {}
