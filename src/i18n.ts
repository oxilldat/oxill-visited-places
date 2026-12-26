import { getLanguage } from 'obsidian';
export type Language = 'auto' | 'ru' | 'en';
let language: Language = 'auto';
export function setLanguage(value: Language): void { language = value; }
export function importLanguage(): 'ru' | 'en' { return (language === 'auto' ? getLanguage() : language).toLowerCase().startsWith('ru') ? 'ru' : 'en'; }
export const t = (ru: string, en: string): string => (language === 'auto' ? getLanguage() : language).startsWith('ru') ? ru : en;
export function errorText(error: unknown): string {
  const code = error instanceof Error ? error.message : '';
  const messages: Record<string, [string, string]> = {
    linkError: ['Вставьте HTTPS-ссылку на карточку организации Яндекс Карт.', 'Paste an HTTPS Yandex Maps organization link.'],
    googleLinkError: ['Вставьте HTTPS-ссылку на место в Google Maps.', 'Paste an HTTPS Google Maps place link.'],
    importLinkError: ['Нужна ссылка на место в Яндекс Картах или Google Maps.', 'A Yandex Maps or Google Maps place link is required.'],
    batchSizeError: ['Вставьте от 1 до 25 ссылок, по одной в строке.', 'Enter 1 to 25 links, one per line.'],
    googleBlockedError: ['Google требует согласия или ограничил доступ. Откройте ссылку в браузере; можно добавить точку вручную через ПКМ.', 'Google requires consent or restricted access. Open the link in a browser; you can add a place manually with a right-click.'],
    googlePointError: ['Google не вернул точную точку места. Скопируйте полную ссылку из браузера или добавьте место через ПКМ на карте.', 'Google did not return the exact place point. Copy the full browser URL or add a place with a right-click on the map.'],
    photoError: ['Не удалось сохранить фото. Поддерживаются JPEG, PNG, WebP и GIF до 15 МБ; свои файлы также могут быть AVIF.', 'Could not save the photo. JPEG, PNG, WebP and GIF up to 15 MB are supported; your uploads may also be AVIF.'],
    coordinateError: ['Проверьте широту и долготу.', 'Check latitude and longitude.'],
    nameError: ['Укажите название места.', 'Enter a place name.'],
    dateError: ['Укажите существующую дату в формате ГГГГ-ММ-ДД.', 'Enter a valid date in YYYY-MM-DD format.'],
    folderError: ['Укажите папку внутри хранилища без скрытых разделов и переходов «..».', 'Choose a vault folder without hidden segments or parent traversal.'],
    parseError: ['Карточку не удалось прочитать. Откройте ссылку в браузере или заполните место вручную.', 'Could not read the card. Open the link in a browser or enter the place manually.'],
    blockedError: ['Яндекс ограничил доступ. Откройте карточку в браузере или заполните место вручную.', 'Yandex restricted access. Open the card in a browser or enter the place manually.'],
    sizeError: ['Ответ сайта слишком большой.', 'The response is too large.'],
    timeoutError: ['Сайт не ответил вовремя. Повторите попытку.', 'The website did not respond in time. Try again.'],
    networkError: ['Не удалось загрузить данные. Проверьте подключение.', 'Could not load the data. Check your connection.'],
    formsManagementError: ['Обновите Oxill Forms через каталог Obsidian и перезапустите приложение.', 'Update Oxill Forms through the Obsidian catalog and restart the app.'],
    formFolderError: ['Укажите название папки форм.', 'Enter a forms folder name.'],
    formSelectionError: ['Выбранная форма удалена или не содержит нужных полей. Проверьте коннектор Oxill Forms в настройках.', 'The selected form is missing or incompatible. Check the Oxill Forms connector in settings.'],
    formsError: ['Включите Oxill Forms: без него карта и настройки недоступны.', 'Enable Oxill Forms: the map and settings require it.'],
    duplicateError: ['Это место уже сохранено. Выберите его на карте для редактирования.', 'This place is already saved. Select it on the map to edit it.'],
    changedError: ['Заметка изменилась во время редактирования. Откройте форму заново.', 'The note changed while editing. Open the form again.'],
    closedError: ['Окно закрыто. Данные не сохранены.', 'The window was closed. Nothing was saved.'],
  };
  const message = messages[code];
  return message ? t(...message) : t('Не удалось выполнить действие. Проверьте доступность заметки и повторите попытку.', 'Could not complete the action. Check the note and try again.');
}
