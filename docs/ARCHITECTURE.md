# `obsidian-interface-toolkit` Architecture

Interface Toolkit is an Obsidian community plugin written in TypeScript and bundled by esbuild into a single `main.js`. It is a bundle of independently optional, local interface features. It currently contains only the plugin entry point and no features.

## Repository Layout

See the layout table in the [Contributing Guidelines][contributing].

## Build and Distribution

`scripts/build.mjs` bundles `src/main.ts` and everything it imports into `main.js` in CommonJS form, with `obsidian`, `electron` and the CodeMirror packages left external because Obsidian provides them. `pnpm run dev` rebuilds on change with an inline source map; `pnpm run build` type-checks first and writes a minified bundle without source maps.

A release publishes `main.js`, `manifest.json` and `styles.css` as assets of a GitHub release whose tag equals the manifest version. `scripts/check-release.mjs` verifies that `package.json`, `manifest.json` and `versions.json` agree, that the tag matches, and that the three files exist. The release procedure is in the [Contributing Guidelines][contributing_release].

<!-- File references -->

[contributing]: CONTRIBUTING.md#️-repository-layout
[contributing_release]: CONTRIBUTING.md#-releasing
