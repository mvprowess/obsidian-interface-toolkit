# Interface Toolkit

Interface Toolkit is an [Obsidian][obsidian] community plugin that bundles small, independently optional interface features. Everything it does is local: no network requests, no accounts, and no changes to your notes.

| Feature                 | What it does                                                                                  |
| ----------------------- | --------------------------------------------------------------------------------------------- |
| Fold properties on open | Properties start folded each time a note opens; expanding them works as usual                 |
| Banners                 | A local image above the note title, from a folder default or the note's own `banner` property |

Each feature has its own switch in **Settings → Interface Toolkit**, and a disabled feature does no work at all.

> [!NOTE]
> Interface Toolkit is in early development (`0.x`). It has been tested on desktop with Obsidian 1.15.1, with the default theme and Minimal. Mobile is not yet tested.

## Installation

The plugin is not yet listed in the community plugin directory. To install it by hand:

1. Download `main.js`, `manifest.json` and `styles.css` from a [release][releases].
2. Copy them into `<your vault>/.obsidian/plugins/interface-toolkit/`.
3. Reload Obsidian and enable **Interface Toolkit** in **Settings → Community plugins**.

## Quick start

With the plugin enabled, open any note that has properties: they appear folded under the **Properties** header. Select the header, or use the **Toggle fold properties** command, to expand them; they stay expanded until another note is opened in that tab.

To give a folder a banner, right-click the folder in the file explorer, select **Set banner**, and choose an image from your vault - or use **Add folder banner** in **Settings → Interface Toolkit**. Every note in that folder now shows the image above its title. To give one note its own banner, add a `banner` property that links to an image:

```yaml
---
banner: '[[Assets/header.png]]'
---
```

## Configuration

### Properties

| Setting                               | Default | Effect                                                                                      |
| ------------------------------------- | ------- | ------------------------------------------------------------------------------------------- |
| **Fold properties when a note opens** | On      | Folds Properties once each time a note opens in a tab, in reading view and Live Preview.    |
| **Keep new notes expanded**           | On      | A note created while Obsidian is running opens expanded the first time, ready for metadata. |

Folding changes only what is shown. The note's frontmatter is never edited, and no folding flag is stored anywhere. Disabling the feature stops further folding and leaves open notes as they are.

### Banners

| Setting               | Default  | Effect                                                                                              |
| --------------------- | -------- | --------------------------------------------------------------------------------------------------- |
| **Show banners**      | On       | Shows banners in reading view and Live Preview. Off removes every banner and stops all banner work. |
| **Banner property**   | `banner` | The property a note uses to set its own banner.                                                     |
| **Height**            | 240      | Banner height in pixels, from 60 to 800.                                                            |
| **Vertical position** | 50       | Which part of a cropped image stays visible, from 0 (top) to 100 (bottom).                          |
| **Full width**        | Off      | Spans the whole width of the note pane instead of the readable line width.                          |
| **Fade lower edge**   | On       | Blends the bottom of the banner into the note.                                                      |
| **Folder banners**    | None     | Folder-to-image mappings. Each can include or exclude subfolders.                                   |

Which banner a note shows:

| The note's `banner` property                                                          | Banner shown                                        |
| ------------------------------------------------------------------------------------- | --------------------------------------------------- |
| Missing, empty or blank                                                               | The folder default, if one applies                  |
| A quoted link such as `"[[header.png]]"`, or a vault path such as `Assets/header.png` | That image, instead of the folder default           |
| `false`                                                                               | None, even if the folder has a default              |
| A missing file, a file that is not an image, a URL, or anything else                  | None - the folder default is not used as a fallback |

For folder defaults, the most specific folder that applies wins: a mapping for `Areas/Work` beats one for `Areas` for notes in `Areas/Work`. A mapping without **Include subfolders** applies only to notes directly in its folder; use `/` as the folder for the whole vault. Renaming a mapped folder or image inside Obsidian updates the mapping.

A folder's context menu offers **Set banner**, or **Change banner** and **Remove banner** once it has one. Notes have no menu item: set a note's banner through its `banner` property.

Images are vault files only (`avif`, `bmp`, `gif`, `jpeg`, `jpg`, `png`, `svg`, `webp`). The plugin never downloads anything and never adds or changes properties in your notes.

## Development

Contributor setup, building, testing and releasing are described in the [Contributing Guidelines][contributing]; how the plugin works and where its limits are is in the [Architecture][architecture]. Report vulnerabilities privately as described in the [Security Policy][security], and see the [Code of Conduct][conduct] for participation.

## License

Interface Toolkit is released under the [MIT License][license].

<!-- File references -->

[license]: LICENSE
[contributing]: docs/CONTRIBUTING.md
[architecture]: docs/ARCHITECTURE.md
[conduct]: docs/CODE_OF_CONDUCT.md
[security]: docs/SECURITY.md

<!-- General links -->

[releases]: https://github.com/mvprowess/obsidian-interface-toolkit/releases

<!-- Third-party -->

[obsidian]: https://obsidian.md/
