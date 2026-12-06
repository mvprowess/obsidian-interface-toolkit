# `obsidian-interface-toolkit` Architecture

Interface Toolkit is an Obsidian community plugin written in TypeScript and bundled by esbuild into a single `main.js`. It is a bundle of independently optional, local interface features: Properties folding and banners.

The plugin entry point owns settings and lifecycle; each feature is provided by a module, a self-contained Obsidian `Component` under `src/modules/` that is started and stopped as its feature's setting changes. Nothing writes to notes, and nothing leaves the device.

## Repository Layout

See the layout table in the [Contributing Guidelines][contributing].

## Plugin Lifecycle

`src/main.ts` loads the settings, registers the settings tab and calls `applyModules()`, which compares each feature's `enabled` setting with whether its module is running:

- Enabling a feature adds its module as a child component of the plugin, which loads it.
- Disabling removes the child, which unloads it: Obsidian detaches every event registered through `registerEvent` and the module undoes its own work in `onunload`.
- Unloading the plugin unloads every running module the same way.

Modules read the settings object live through `ToolkitHost` (`src/types.ts`) and never hold a copy, so a changed option takes effect on the module's next reaction.

## Settings

The settings live in the plugin's `data.json`. `normalizeSettings()` (`src/settings/settings.ts`) builds a complete settings object from whatever was stored: a missing or mistyped field takes its default and unknown fields are dropped, so a hand-edited or older `data.json` cannot put the plugin in an undefined state. The settings tab saves after every change and calls `applyModules()`.

## Properties Folding

`src/modules/properties-fold/` folds the in-document Properties of a note when it opens.

### Properties folding behavior

- A Markdown tab is handled once per opened file. When it shows a different file than last time, its Properties are folded; until then the tab is left alone. A manual expansion therefore survives typing, focus changes, layout changes and switches between reading view and Live Preview.
- Renaming the open note does not count as opening a new one. Opening another note in the tab and coming back does, and folds again.
- Every open Markdown tab is covered, not only the active one: notes opened in splits or background tabs are folded when they load, and expanded notes in other tabs are not touched.
- Notes restored on startup are folded once the workspace layout is ready. Enabling the feature, or the plugin, while notes are open folds those notes once.
- With **Keep new notes expanded** on (the default), a note created while the feature is enabled opens expanded the first time, so its properties can be filled in. It folds like any other note on its next open. Notes created by another device and arriving through sync count as new as well, because Obsidian reports them the same way.
- Disabling the feature stops further folding and leaves every open note as it is.

### Properties folding mechanism

Folding happens where Obsidian loads a note into a view. The module wraps `MarkdownView.prototype.setViewData(data, clear)` - public `TextFileView` API, where `clear` means a different file is being loaded.

After Obsidian's own implementation has run and applied the note's saved fold state, in the same synchronous call, the module folds the Properties. Nothing is drawn in between, so a note never shows its Properties expanded before they fold, which a fold applied from a later workspace event would.

The module compares each `MarkdownView` with the `TFile` it was last handled for (a `WeakMap`, so closed tabs are not retained). Loading the same file into a view again, as when Obsidian rebuilds a view, does not refold.

The workspace `file-open` and `layout-change` events remain as a fallback: each walks the open Markdown tabs and handles any view whose file it has not handled yet.

That covers notes already open when the module starts and any Obsidian release where the wrap cannot be installed. Tabs Obsidian has not loaded yet (deferred background tabs) are skipped and handled when they load.

A tab that is still opening its note is re-checked after 50 ms, for at most 5 seconds, because Obsidian applies the saved fold state at the end of opening; the timer is cleared on unload. There is no polling otherwise and no `MutationObserver`.

### Properties folding internals

Obsidian has no public API for folding Properties. `src/modules/properties-fold/internals.ts` is the only code that touches undocumented internals, all checked against Obsidian 1.15.1:

| Internal                                    | Used for                                                                 |
| ------------------------------------------- | ------------------------------------------------------------------------ |
| `MarkdownView.metadataEditor.collapsed`     | Reading the current fold state                                           |
| `MarkdownView.metadataEditor.setCollapse()` | Folding without animation, which Obsidian does not record as a user fold |
| `WorkspaceLeaf.working`                     | Detecting a tab that is still opening its file                           |

Each accessor checks the shape it needs. On an Obsidian release where the shape differs, Properties are simply not folded; nothing throws.

The same file holds the `setViewData` wrap, the only place the plugin wraps Obsidian code:

- Obsidian's implementation always runs first, with the same arguments; the module only acts afterwards, and an error in its fold is contained.
- Unloading the module removes the wrap. If another plugin wrapped the method after this one, removing it would drop that plugin's wrapper too, so the wrap stays in place as a pass-through instead and does nothing.
- If the method is missing, no wrap is installed and folding falls back to the workspace events.

Because the plugin folds with Obsidian's non-recording call, it never changes Obsidian's own per-note fold memory: a fold applied by the plugin is not saved, while a fold or expansion made by hand is saved by Obsidian as usual.

## Banners

`src/modules/banners/` shows a vault image above the inline title of each open note that has one. The plugin never writes to notes for this: it reads the metadata cache and the settings.

### Choosing the banner

Selection is pure logic in `resolve.ts`, unit-tested without Obsidian:

1. `readOverride()` reads the note's banner property (default key `banner`). Missing, `null`, empty or blank means _absent_; `false` means _off_; a link Obsidian parsed from the property (`frontmatterLinks`) or a non-empty string without a URI scheme is a _reference_; anything else - numbers, `true`, lists, objects, URLs, link syntax Obsidian did not parse - is _invalid_.

   Link syntax is interpreted by Obsidian, never by the plugin: an unquoted `[[image.png]]` is a YAML list and is refused.

2. `chooseBanner()` applies precedence. A reference overrides the folder default. _Off_ and _invalid_ show nothing, without falling back to the folder default, so a broken reference is visible rather than silently replaced. _Absent_ uses `findFolderBanner()`.
3. `findFolderBanner()` considers the mappings for the note's own folder and those of its ancestors that include subfolders, and picks the deepest folder. Ties go to the first mapping in the list. Mappings without an image are ignored; the vault root is the empty folder `""`, entered as `/`.
4. `resolveImage()` looks the reference up - an exact vault path first, then `metadataCache.getFirstLinkpathDest()` relative to the note - and accepts only `avif`, `bmp`, `gif`, `jpeg`, `jpg`, `png`, `svg` and `webp` files. A missing file or another file type shows nothing.

### Rendering

`BannerModule` (`banners.ts`) owns one `BannerView` (`banner-view.ts`) per open `MarkdownView`. Each refresh walks the open Markdown tabs and, per tab, removes the banner when none applies, or creates or updates it and places it immediately before the inline title.

Obsidian moves the inline title between reading view and Live Preview, so placing the banner relative to it covers both modes; with the inline title hidden by the app setting, the banner still shows in the same place. The order is banner, inline title, Properties.

- The image comes from `vault.getResourcePath()`, Obsidian's local resource URL; it changes when the file changes, so a replaced image reloads.
- Height, vertical position and fade are applied as CSS variables and a class on the banner element (`styles.css`), so a settings change updates open banners without reloading the image.
- The banner's horizontal extent is measured, not left to the theme, because themes lay out the note column differently - the default theme limits the whole column to the readable line width, Minimal only some elements.
- In the text column the banner takes the inline title's left edge and width; at **Full width** it takes the scroll pane's left edge and inner width (excluding the scrollbar) and, except on phones, moves up to the pane's top edge.
- The measurements are applied as CSS variables; a `ResizeObserver` on that tab's scroll pane and inline title re-measures on resizes and is disconnected with the banner. Without an inline title box, the theme's own layout applies.
- A file that exists but cannot be decoded hides the banner instead of showing a broken image.
- A tab has at most one banner: elements of the banner class that the running instance does not own are removed from the tab on each refresh.

A refresh runs on workspace `layout-change` and `file-open`, on metadata `changed` for an open note, on vault `rename`, on `delete` or `modify` of a displayed image, and on `create` of an image file, which may be one a note is waiting for.

While a tab switches between reading view and Live Preview, Obsidian briefly detaches the inline title, and no event follows its reattachment. A refresh that finds a tab in that state removes its banner, so no stale image shows, and looks again after 50 ms, for at most 5 seconds.

It touches only the open tabs, does not scan the vault, and loads no image for a note that is not open. Measured in the headless acceptance run with two panes open, a refresh takes about 0.02 ms.

Disabling the feature or the plugin removes every banner element and all listeners.

### Folder context menu

The module adds items to a folder's context menu in the file explorer (workspace `file-menu`): **Set banner** when no mapping exists for exactly that folder, otherwise **Change banner** and **Remove banner**. Set and change open a fuzzy picker of the vault's image files (`image-picker.ts`).

Setting adds a mapping that includes subfolders; changing replaces the image of the folder's first mapping and keeps its subfolder setting; removing deletes every mapping for that folder (`mappings.ts`). The items edit and save only the plugin settings.

Notes get no menu item: a note's own banner is its banner property, which Obsidian's Properties editor already edits, and the plugin does not write to notes.

### Settings maintenance

When a folder or image is renamed inside Obsidian, mappings that name it by exact vault path are rewritten and the settings saved (`rebaseFolderBanners()` in `mappings.ts`); a mapping that names its image by link text is left as written.

Deleting a mapped image leaves the mapping in place; the settings tab marks a mapping whose folder or image is not found. The folder and image suggestions in the settings tab list vault folders and image files only while the user types in those fields.

### Banner internals

`src/modules/banners/internals.ts` reads the undocumented `MarkdownView.inlineTitleEl` field and falls back to the `.inline-title` element in the view, the class themes also target. It finds the scroll pane as the closest `.cm-scroller` (Live Preview and source mode) or `.markdown-preview-view` (reading view). Checked against Obsidian 1.15.1 with the default theme and Minimal 9.1.4.

## Build and Distribution

`scripts/build.mjs` bundles `src/main.ts` and everything it imports into `main.js` in CommonJS form, with `obsidian`, `electron` and the CodeMirror packages left external because Obsidian provides them. `pnpm run dev` rebuilds on change with an inline source map; `pnpm run build` type-checks first and writes a minified bundle without source maps.

A release publishes `main.js`, `manifest.json` and `styles.css` as assets of a GitHub release whose tag equals the manifest version. `scripts/check-release.mjs` verifies that `package.json`, `manifest.json` and `versions.json` agree, that the tag matches, and that the three files exist. The release procedure is in the [Contributing Guidelines][contributing_release].

<!-- File references -->

[contributing]: CONTRIBUTING.md#️-repository-layout
[contributing_release]: CONTRIBUTING.md#-releasing
