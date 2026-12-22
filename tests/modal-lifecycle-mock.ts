export class PlacesModal {
  static opens = 0;
  closed = false;
  constructor(private plugin: { modal: PlacesModal | null }) {}
  open(): void { PlacesModal.opens++; }
  close(): void { this.closed = true; this.plugin.modal = null; }
  async refresh(): Promise<void> {}
}
