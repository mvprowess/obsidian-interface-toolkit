# `obsidian-interface-toolkit` Architecture

Interface Toolkit is an Obsidian community plugin written in TypeScript and bundled by esbuild into a single `main.js`. It is a bundle of independently optional, local interface features. The plugin entry point owns settings and lifecycle; each feature is a self-contained Obsidian `Component` that is started and stopped as its setting changes. Nothing writes to notes, and nothing leaves the device.

## Repository Layout

See the layout table in the [Contributing Guidelines][contributing].

## Plugin Lifecycle

`src/main.ts` loads the settings, registers the settings tab and calls `applyFeatures()`, which compares each feature's `enabled` setting with whether it is running:

- Enabling adds the feature as a child component of the plugin, which loads it.
- Disabling removes the child, which unloads it: Obsidian detaches every event registered through `registerEvent` and the feature undoes its own work in `onunload`.
- Unloading the plugin unloads every running feature the same way.

Features read the settings object live through `ToolkitHost` (`src/types.ts`) and never hold a copy, so a changed option takes effect on the feature's next reaction.

## Settings

The settings live in the plugin's `data.json`. `normalizeSettings()` (`src/settings/settings.ts`) builds a complete settings object from whatever was stored: a missing or mistyped field takes its default and unknown fields are dropped, so a hand-edited or older `data.json` cannot put the plugin in an undefined state. The settings tab saves after every change and calls `applyFeatures()`.

## Properties Folding

`src/features/properties-fold/` folds the in-document Properties of a note when it opens.

### Behavior

- A Markdown tab is handled once per opened file. When it shows a different file than last time, its Properties are folded; until then the tab is left alone. A manual expansion therefore survives typing, focus changes, layout changes and switches between reading view and Live Preview.
- Renaming the open note does not count as opening a new one. Opening another note in the tab and coming back does, and folds again.
- Every open Markdown tab is covered, not only the active one: notes opened in splits or background tabs are folded when they load, and expanded notes in other tabs are not touched.
- Notes restored on startup are folded once the workspace layout is ready. Enabling the feature, or the plugin, while notes are open folds those notes once.
- With **Keep new notes expanded** on (the default), a note created while the feature is running opens expanded the first time, so its properties can be filled in. It folds like any other note on its next open. Notes created by another device and arriving through sync count as new as well, because Obsidian reports them the same way.
- Disabling the feature stops further folding and leaves every open note as it is.

### How it works

The feature listens to the workspace `file-open` and `layout-change` events. Each reaction walks the open Markdown tabs and compares each `MarkdownView` with the `TFile` it was last handled for (a `WeakMap`, so closed tabs are not retained). Tabs Obsidian has not loaded yet (deferred background tabs) are skipped and handled when they load.

Obsidian restores a note's saved fold state at the end of opening it, which would undo a fold applied while the tab is still opening. Such a tab is skipped and re-checked after 50 ms, for at most 5 seconds; this timer exists only while a tab is opening and is cleared on unload. There is no polling otherwise and no `MutationObserver`.

### Compatibility boundary

Obsidian has no public API for folding Properties. `src/features/properties-fold/internals.ts` is the only code that touches undocumented internals, all checked against Obsidian 1.15.1:

| Internal                                    | Used for                                                                 |
| ------------------------------------------- | ------------------------------------------------------------------------ |
| `MarkdownView.metadataEditor.collapsed`     | Reading the current fold state                                           |
| `MarkdownView.metadataEditor.setCollapse()` | Folding without animation, which Obsidian does not record as a user fold |
| `WorkspaceLeaf.working`                     | Detecting a tab that is still opening its file                           |

Each accessor checks the shape it needs. On an Obsidian release where the shape differs, Properties are simply not folded; nothing throws.

Because the plugin folds with Obsidian's non-recording call, it never changes Obsidian's own per-note fold memory: a fold applied by the plugin is not saved, while a fold or expansion made by hand is saved by Obsidian as usual.

## Build and Distribution

`scripts/build.mjs` bundles `src/main.ts` and everything it imports into `main.js` in CommonJS form, with `obsidian`, `electron` and the CodeMirror packages left external because Obsidian provides them. `pnpm run dev` rebuilds on change with an inline source map; `pnpm run build` type-checks first and writes a minified bundle without source maps.

A release publishes `main.js`, `manifest.json` and `styles.css` as assets of a GitHub release whose tag equals the manifest version. `scripts/check-release.mjs` verifies that `package.json`, `manifest.json` and `versions.json` agree, that the tag matches, and that the three files exist. The release procedure is in the [Contributing Guidelines][contributing_release].

<!-- File references -->

[contributing]: CONTRIBUTING.md#️-repository-layout
[contributing_release]: CONTRIBUTING.md#-releasing
