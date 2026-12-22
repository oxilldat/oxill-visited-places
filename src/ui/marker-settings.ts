import { getIconIds, setIcon, type Setting } from 'obsidian';
import { MARKER_COLORS, type MarkerStyle } from '../core/marker-style';
import { t } from '../i18n';
export class MarkerSettings {
  private cleanup: (() => void) | null = null;
  close(): void { this.cleanup?.(); this.cleanup = null; }
  render(setting: Setting, style: MarkerStyle, save: () => Promise<void>): void {
    const controls = setting.controlEl.createDiv('oxvp-marker-settings');
    const preview = controls.createSpan({ cls: `oxvp-marker-preview oxvp-color-${style.color} oxvp-ink-${style.ink}`, attr: { 'aria-hidden': 'true' } }); setIcon(preview, style.icon);
    const iconButton = controls.createEl('button', { text: t('Иконка', 'Icon') });
    iconButton.onclick = () => this.open(controls, iconButton, pop => {
      const search = pop.createEl('input', { type: 'search', placeholder: t('Найти иконку', 'Search icons'), attr: { 'aria-label': t('Найти иконку', 'Search icons') } });
      const grid = pop.createDiv('oxvp-icon-grid');
      const more = pop.createEl('button', { text: t('Показать ещё', 'Show more') }); let limit = 120;
      const icons = [...new Set(getIconIds().map(id => id.replace(/^lucide-/, '')))];
      const draw = () => {
        grid.empty(); const found = icons.filter(id => id.includes(search.value.trim().toLowerCase()));
        for (const id of found.slice(0, limit)) {
          const button = grid.createEl('button', { attr: { title: id, 'aria-label': id, 'aria-pressed': String(style.icon === id) } }); setIcon(button, id);
          button.onclick = () => { style.icon = id; this.close(); void save(); };
        }
        more.hidden = found.length <= limit;
        if (!found.length) grid.createSpan({ text: t('Иконки не найдены', 'No icons found') });
      };
      search.oninput = () => { limit = 120; draw(); }; more.onclick = () => { limit += 120; draw(); }; draw(); search.focus();
    });
    const colorButton = controls.createEl('button', { text: t('Цвет', 'Color') });
    colorButton.onclick = () => this.open(controls, colorButton, pop => {
      const palette = pop.createDiv('oxvp-color-palette');
      const names = [t('Фиолетовый', 'Purple'), t('Лиловый', 'Violet'), t('Синий', 'Blue'), t('Голубой', 'Sky'), t('Бирюзовый', 'Cyan'), t('Морская волна', 'Teal'), t('Зелёный', 'Green'), t('Салатовый', 'Lime'), t('Жёлтый', 'Yellow'), t('Оранжевый', 'Orange'), t('Красный', 'Red'), t('Розовый', 'Pink'), t('Коричневый', 'Brown'), t('Графитовый', 'Slate'), t('Серый', 'Gray')];
      MARKER_COLORS.forEach((color, i) => {
        const button = palette.createEl('button', { cls: `oxvp-color-dot oxvp-color-${color}`, attr: { title: names[i]!, 'aria-label': names[i]!, 'aria-pressed': String(style.color === color) } });
        button.onclick = () => { style.color = color; this.close(); void save(); };
      });
      palette.querySelector<HTMLButtonElement>('button')?.focus();
    });
    for (const ink of ['white', 'black'] as const) {
      const label = ink === 'white' ? t('Белая иконка', 'White icon') : t('Чёрная иконка', 'Black icon');
      const button = controls.createEl('button', { cls: `oxvp-ink-choice oxvp-ink-${ink}`, attr: { title: label, 'aria-label': label, 'aria-pressed': String(style.ink === ink) } }); setIcon(button, 'circle');
      button.onclick = () => { style.ink = ink; void save(); };
    }
  }
  private open(host: HTMLElement, anchor: HTMLButtonElement, render: (pop: HTMLElement) => void): void {
    this.close(); const doc = host.ownerDocument;
    const pop = host.createDiv('oxvp-marker-pop'); pop.setAttribute('role', 'dialog'); pop.setAttribute('aria-label', anchor.textContent ?? '');
    pop.setAttribute('popover', 'manual'); pop.showPopover();
    anchor.setAttribute('aria-expanded', 'true');
    const outside = (event: PointerEvent) => { if (!pop.contains(event.target as Node) && !anchor.contains(event.target as Node)) this.close(); };
    const escape = (event: KeyboardEvent) => { if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); this.close(); anchor.focus(); } };
    const scroll = (event: Event) => { if (!pop.contains(event.target as Node)) this.close(); };
    this.cleanup = () => { pop.hidePopover(); pop.remove(); anchor.setAttribute('aria-expanded', 'false'); doc.removeEventListener('pointerdown', outside); doc.removeEventListener('keydown', escape, true); doc.removeEventListener('scroll', scroll, true); };
    doc.addEventListener('pointerdown', outside); doc.addEventListener('keydown', escape, true); render(pop);
    const rect = anchor.getBoundingClientRect(); const view = doc.defaultView;
    const left = Math.max(8, Math.min(rect.right - pop.offsetWidth, (view?.innerWidth ?? 800) - pop.offsetWidth - 8));
    const top = rect.bottom + pop.offsetHeight + 8 > (view?.innerHeight ?? 600) ? Math.max(8, rect.top - pop.offsetHeight - 8) : rect.bottom + 8;
    pop.setCssStyles({ left: `${left}px`, top: `${top}px` }); doc.addEventListener('scroll', scroll, true);
  }
}
