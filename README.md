# Oxill Visited Places

[Русская версия](README_RU.md)

Save places as Markdown notes and explore them in a map window. Import Yandex Maps or Google Maps links through Oxill Forms, or right-click the map to add a place at the selected point.

## Features

- Map and vertically scrolling card library, with shared search and Want to visit / Visited filters.
- Animated switches between modes and a smooth camera flight when selecting a library card; reduced-motion preferences are respected.
- Place details with photos, address, description and your own notes. A small round button at the bottom-left of the photo toggles the place status without opening a form.
- A random saved card on opening; a helpful empty state for a new collection.
- Yandex Maps and Google Maps import with a review form before saving.
- Batches of up to 25 links, reviewed individually; existing places are skipped.
- Local photo uploads through Forms and a download icon to save a selected remote photo.
- Russian and English interface, selected in settings or inherited from Obsidian.

## Installation

Desktop Obsidian 1.13.1 or later is required. Install and enable [Oxill Forms](https://github.com/oxilldat/oxill-forms) 0.2.4 or later for the plugin to work. Without Forms, the map and working settings are blocked. This is a standalone plugin: Maps and Bases are not required and their files are not changed.

Download `main.js`, `manifest.json`, and `styles.css` from the [latest release](https://github.com/oxilldat/oxill-visited-places/releases/latest). Copy them into `<Vault>/.obsidian/plugins/oxill-visited-places/`, restart Obsidian, and enable the plugin in Community plugins. The plugin is not yet listed in the community directory.

## Usage

1. Click the map ribbon icon or run **Open places map**.
2. Choose **Add place → Yandex Maps / Google Maps**, and paste a public place link. Alternatively, right-click the map and choose **Add place here**.
3. Review the imported fields in Oxill Forms. Add missing details, a visit date, your own notes or a local photo, then save.
4. Switch between **Map** and **Places**. Choose a library card to return to the map and fly to that location. Library scroll position is restored on return. Click a marker to view the place. The download icon beside the gallery arrows saves the displayed remote photo to your vault.
5. Use **Edit** to update a place or **Open note** to open its Markdown file. The **Close map when opening a note** setting controls whether the map closes afterwards.

**Multiple links** accepts one link per line, up to 25. Each new place has its own confirmation form. Cancelling stops the remaining queue without removing places already saved. A dismissible result banner shows totals. Expand errors to retry a failed link or open it in a browser; duplicate imports do not overwrite notes.

## Marker appearance and motion

Settings → Status markers controls the Want to visit and Visited markers. Choose an icon using the searchable Obsidian icon registry, a circle color from 15 preset swatches, and white or black icon ink. Appearance is shared by all places with that status; the status itself remains in the note. Existing notes require no migration.

Selecting a library card shows the map over 0.5 seconds, then flies to the location over 3.8 seconds with gradual acceleration and deceleration. Reduced-motion preferences skip these animations.

## Oxill Forms connector

No setup clicks are needed. When the plugin starts with Oxill Forms enabled, it automatically creates four required forms in the dedicated Oxill Visited Places group: Yandex link, Google link, batch import and place details. Repeated starts reuse them without duplicates; unrelated forms are retained. Oxill Forms 0.2.4 from the community catalog is supported through an isolated compatibility bridge using its existing plugin persistence methods. Newer builds use the form-management API directly.

Without a compatible enabled Oxill Forms, settings show a download link followed by a short explanation of its purpose and automatic setup. There is no separate popup. The map remains unavailable until Forms is enabled.

Settings show an explanation that these required forms should not be deleted or have their fields changed. If you deliberately move or rename them in Forms, expand **Form locations and names** and save the folder and four names/identifiers. The folder disambiguates titles; exact identifiers remain unique. This updates references without moving or overwriting forms. After a Forms reinstall, missing generated forms are restored. Missing custom selections or incompatible existing forms are reported instead of replaced.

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

Generated form identifiers use Latin camelCase: `oxvpYandexLink`, `oxvpGoogleLink`, `oxvpBatchLinks`, `oxvpPlace`. Legacy dashed IDs are renamed through the Forms API with fields retained and connector references updated.
