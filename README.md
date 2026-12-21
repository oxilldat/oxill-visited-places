# Oxill Visited Places

[Русская версия](README_RU.md)

Save places as Markdown notes and explore them in a map window. Import Yandex Maps or Google Maps links through Oxill Forms, or right-click the map to add a place at the selected point.

## Features

- Map markers, search, and Want to visit / Visited filters.
- Place details with photos, address, description and your own notes.
- A random saved card on opening; a helpful empty state for a new collection.
- Yandex Maps and Google Maps import with a review form before saving.
- Batches of up to 25 links, reviewed individually; existing places are skipped.
- Local photo uploads through Forms and a download icon to save a selected remote photo.
- Russian and English interface, selected in settings or inherited from Obsidian.

## Installation

Desktop Obsidian 1.13.1 or later is required. Install and enable [Oxill Forms](https://github.com/oxilldat/oxill-forms) 0.2.4 or later to add or edit places. Viewing saved places works without Forms. This is a standalone plugin: Maps and Bases are not required and their files are not changed.

Download `main.js`, `manifest.json`, and `styles.css` from the [latest release](https://github.com/oxilldat/oxill-visited-places/releases/latest). Copy them into `<Vault>/.obsidian/plugins/oxill-visited-places/`, restart Obsidian, and enable the plugin in Community plugins. The plugin is not yet listed in the community directory.

## Usage

1. Click the map ribbon icon or run **Open places map**.
2. Choose **Add place → Yandex Maps / Google Maps**, and paste a public place link. Alternatively, right-click the map and choose **Add place here**.
3. Review the imported fields in Oxill Forms. Add missing details, a visit date, your own notes or a local photo, then save.
4. Click a marker or list entry to view the place. The download icon beside the gallery arrows saves the displayed remote photo to your vault.
5. Use **Edit** to update a place or **Open note** to open its Markdown file. The **Close map when opening a note** setting controls whether the map closes afterwards.

**Multiple links** accepts one link per line, up to 25. Each new place has its own confirmation form. Cancelling stops the remaining queue without removing places already saved. Errors are reported; duplicate imports do not overwrite notes.

## Storage and settings

New notes are stored in `Places` by default. Change the notes and photo folders in settings. Subfolders are included. Changing a folder does not move existing files. Folder edits apply on Enter or blur; invalid paths retain the previous setting.

Notes use `oxill_place: true` and `coordinates: [latitude, longitude]`. Frontmatter stores the status, address, description, source URL, provider ID and photo references. Your personal text is stored in the note body. Local attachments are listed in `place_local_photos`; remote URLs are listed in `place_photos`. Legacy Yandex notes remain compatible. Unknown properties are retained when editing, and a stale edit is rejected if the note changed while the form was open.

Notes can be used in Bases manually. The standalone map does not provide a Bases view. An existing Maps provider is needed for a separate Bases map view.

## Network use and privacy

- No plugin account, API key, proxy, payments or telemetry are required. No note contents are uploaded by this plugin.
- Import requests the public place page from Yandex Maps or Google Maps. Short links are resolved by the service. Google import may additionally request the place resource declared in that page. The service receives the requested URL and ordinary network information.
- Map backgrounds, tiles and related style resources load from OpenFreeMap and the servers referenced by its styles. Providers receive requests for the regions you view.
- Remote photos load from `avatars.mds.yandex.net` or approved `lh3`–`lh6.googleusercontent.com` photo paths when a card is viewed. Disable **Show online photos** to prevent displaying remote photos. Local photos remain available.
- The download icon requests the selected photo and saves it in the configured vault photo folder. Supported downloaded formats: JPEG, PNG, WebP and GIF, up to 15 MB. Local uploads also support AVIF. Remote links may expire.
- Settings include a static author contact/support card linking to Telegram, Boosty and YouTube. The avatar and icons are bundled; links open only when clicked.
- The plugin does not access files outside the vault or install/update itself or other plugins.

## Import limitations

Website markup is not a stable API. Missing fields, access restrictions, consent screens and CAPTCHA can prevent import. These restrictions are not bypassed. Review data before saving and add a point manually if needed. Observe the services' terms and photo authors' rights.

Google may return partial data: the tested British Museum response provided a name, exact coordinates, address, description and photos; the tested Eiffel Tower response provided a name and exact coordinates. Missing fields remain editable. Camera centers, generic search text, reviews and nearby-place photos are not substituted for place data.

Requests have a 20-second timeout. Obsidian's request API cannot cancel a request already running; timed-out results are not saved. Size limits are checked after receiving the response. Saved notes, local photos and the place list work offline; map backgrounds and remote photos require a connection.

## Development

```sh
npm ci --ignore-scripts
npm run check
npm test
npm run build
```

Source code lives in `src/`. Edit `styles.source.css`; `main.js`, `main.css` and `styles.css` are generated artifacts. Build scripts do not install into a vault. Tests cover shortened public-card fixtures, URL and field validation, source selection, local photo paths, Markdown persistence and stale-edit protection. Preview mocks do not replace testing inside Obsidian.

## License

MIT, copyright oxill. MapLibre GL JS and bundled dependencies retain their own licenses; see [third-party notices](THIRD_PARTY_NOTICES.txt).
