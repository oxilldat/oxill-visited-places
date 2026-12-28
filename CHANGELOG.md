# Changelog

## 1.0.1

- Defer map-engine initialization until the places window is first opened.
- Read the configured places subtree and cache parsed notes; unrelated vault events no longer refresh the collection.
- Reuse markers and library cards instead of recreating them on selection; skip updates to the hidden map.
- Preserve custom marker styles when the theme changes.
- Stop form setup between asynchronous operations after unload and restrict legacy renames to compatible linked forms.
- Release the note cache when closing the window and stop cancelled scans between batches.

## 1.0.0

- Official stable release: the first stable stage after the 0.x beta series.
- Import requests now follow the selected interface language (English, Russian, or Obsidian language in Auto mode).
- Google Maps short links preserve the exact place identity when reopening the localized card and loading its details.
- Yandex Maps requests use the matching language and domain; unavailable translations remain editable empty fields.
- Existing notes and manually entered data are unchanged.
- Added regression coverage for locale selection, short-link requests and incomplete provider responses.

## 0.3.0

- Карта и библиотека карточек с общими фильтрами и восстановлением прокрутки.
- Появление карты за 0,5 секунды и плавный перелёт к выбранному месту за 3,8 секунды; поддержка уменьшения движения.
- Компактная плашка массового импорта с раскрытием ошибок и повтором отдельных ссылок.
- Круглые маркеры статусов: иконки Obsidian, палитра из 15 цветов и белая/чёрная иконка.
- Кнопка быстрой смены статуса в левом нижнем углу фотографии.
- Автоматическая подготовка служебных форм, латинские идентификаторы camelCase и сохранное переименование прежних форм.
- Совместимость с Oxill Forms 0.2.4 из каталога; восстановление служебных форм после переустановки.
- Блок зависимости с пояснением и стандартной кнопкой «Найти в каталоге», мягко выделяющейся при наведении.
- Упрощённые настройки коннектора и отдельная карточка контактов.
- Сценарные тесты подключения, отключения и запуска; исправлен отложенный запуск после выгрузки плагина.

## 0.2.0

- Настройки переведены на нативные группы с поддержкой поиска Obsidian; подключения выделены в отдельные разделы.
- Статус Oxill Forms и проверка папок рядом с полем.

- Настройка закрытия карты при открытии заметки и выбор русского/английского языка.
- Только настольный Obsidian.
- Компактная панель фото с иконками стрелок и сохранения; выровнен переключатель статусов.

- Пустая карточка с подсказкой и случайное место при открытии окна.
- Меню добавления с Яндекс Картами, Google Maps и пакетным импортом до 25 ссылок.
- Парсер публичных карточек Google Maps с заполнением доступных полей; частичные ответы можно дополнить.
- Ручное добавление через ПКМ на карте с готовыми координатами.
- Сохранение выбранного удалённого фото в хранилище и добавление своей фотографии через Forms.
- Обратная совместимость заметок Яндекса.

## 0.1.0

- Модальное окно карты, поиск и фильтры сохранённых мест.
- Импорт публичной карточки Яндекс Карт без API-ключа с подтверждением через Oxill Forms.
- Боковая карточка с фотографиями, описанием и личными записями.
- Сохранение и редактирование Markdown с защитой от устаревшего сохранения.
- Ручной ввод и русский/английский интерфейс.
- Убрана кнопка создания Bases; управление масштабом изолировано от стилей Obsidian.
