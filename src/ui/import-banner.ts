import { setIcon } from 'obsidian';
import { t } from '../i18n';

export interface ImportFailure { link: string; index: number; message: string }
export class ImportBanner {
  constructor(private el: HTMLElement, private retry: (link: string) => void) {}
  clear(): void { this.el.empty(); this.el.className = 'oxvp-notice'; }
  message(text: string, tone: 'info' | 'error' = 'info', loading = false): void {
    this.clear(); if (!text) return;
    this.el.classList.add(`is-${tone}`);
    const row = this.el.createDiv('oxvp-banner-row');
    const icon = row.createSpan('oxvp-banner-icon'); setIcon(icon, loading ? 'loader-circle' : tone === 'error' ? 'circle-alert' : 'info');
    if (loading) icon.classList.add('is-spinning');
    row.createSpan({ cls: 'oxvp-banner-summary', text, attr: { role: 'status', 'aria-live': 'polite' } });
    if (!loading) this.closeButton(row);
  }
  result(saved: number, skipped: number, failures: ImportFailure[], cancelled: boolean): void {
    this.clear(); this.el.classList.add(failures.length ? 'is-warning' : 'is-success');
    const row = this.el.createDiv('oxvp-banner-row');
    setIcon(row.createSpan('oxvp-banner-icon'), failures.length ? 'triangle-alert' : 'circle-check');
    row.createSpan({ cls: 'oxvp-banner-summary', attr: { role: 'status', 'aria-live': 'polite' }, text:
      t(`Добавлено: ${saved} · Уже были: ${skipped} · Ошибок: ${failures.length}`, `Added: ${saved} · Already saved: ${skipped} · Errors: ${failures.length}`)
      + (cancelled ? t(' · Импорт остановлен', ' · Import stopped') : '') });
    if (failures.length) {
      const details = this.el.createDiv('oxvp-banner-errors'); details.hidden = true;
      const toggle = row.createEl('button', { cls: 'oxvp-banner-toggle', text: t('Показать ошибки', 'Show errors'), attr: { 'aria-expanded': 'false' } });
      toggle.onclick = () => { details.hidden = !details.hidden; toggle.setAttribute('aria-expanded', String(!details.hidden)); toggle.setText(details.hidden ? t('Показать ошибки', 'Show errors') : t('Скрыть ошибки', 'Hide errors')); };
      for (const failure of failures) {
        const item = details.createDiv('oxvp-banner-error');
        const copy = item.createDiv('oxvp-banner-error-copy');
        copy.createEl('strong', { text: t(`Ссылка ${failure.index}`, `Link ${failure.index}`) });
        copy.createEl('p', { text: failure.message });
        // All links originate from the already validated import list.
        const source = copy.createEl('a', { text: failure.link, href: failure.link, attr: { target: '_blank', rel: 'noopener noreferrer' } }); source.title = failure.link;
        const actions = item.createDiv('oxvp-banner-error-actions');
        actions.createEl('button', { text: t('Повторить', 'Retry') }).onclick = () => this.retry(failure.link);
        actions.createEl('a', { text: t('Открыть ссылку', 'Open link'), href: failure.link, attr: { target: '_blank', rel: 'noopener noreferrer' } });
      }
    }
    this.closeButton(row);
  }
  private closeButton(row: HTMLElement): void {
    const close = row.createEl('button', { cls: 'oxvp-banner-close', attr: { 'aria-label': t('Закрыть сообщение', 'Dismiss message') } });
    setIcon(close, 'x'); close.onclick = () => this.clear();
  }
}
