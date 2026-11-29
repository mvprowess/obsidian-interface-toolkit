# Interface Toolkit

Interface Toolkit is an [Obsidian][obsidian] community plugin that bundles small, independently optional interface features. Everything it does is local: no network requests, no accounts, and no changes to your notes.

| Feature                 | What it does                                                                  |
| ----------------------- | ----------------------------------------------------------------------------- |
| Fold properties on open | Properties start folded each time a note opens; expanding them works as usual |

Each feature has its own switch in **Settings → Interface Toolkit**, and a disabled feature does no work at all.

> [!NOTE]
> Interface Toolkit is in early development (`0.x`). It has been tested on desktop with Obsidian 1.15.1. Mobile is not yet tested.

## Installation

The plugin is not yet listed in the community plugin directory. To install it by hand:

1. Download `main.js`, `manifest.json` and `styles.css` from a [release][releases].
2. Copy them into `<your vault>/.obsidian/plugins/interface-toolkit/`.
3. Reload Obsidian and enable **Interface Toolkit** in **Settings → Community plugins**.

## Quick start

With the plugin enabled, open any note that has properties: they appear folded under the **Properties** header. Select the header, or use the **Toggle fold properties** command, to expand them; they stay expanded until another note is opened in that tab.

## Configuration

### Properties

| Setting                               | Default | Effect                                                                                      |
| ------------------------------------- | ------- | ------------------------------------------------------------------------------------------- |
| **Fold properties when a note opens** | On      | Folds Properties once each time a note opens in a tab, in reading view and Live Preview.    |
| **Keep new notes expanded**           | On      | A note created while Obsidian is running opens expanded the first time, ready for metadata. |

Folding changes only what is shown. The note's frontmatter is never edited, and no folding flag is stored anywhere. Disabling the feature stops further folding and leaves open notes as they are.

## Development

Contributor setup, building, testing and releasing are described in the [Contributing Guidelines][contributing]; how the plugin works and where its limits are is in the [Architecture][architecture]. Report vulnerabilities privately as described in the [Security Policy][security], and see the [Code of Conduct][conduct] for participation.

## License

See [LICENSE][license].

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
