# AGENTS.md - `obsidian-interface-toolkit`

`obsidian-interface-toolkit` is the Obsidian community plugin Interface Toolkit (`id: interface-toolkit`): a small bundle of independently optional, local interface features. It is MIT licensed. This file records what an agent otherwise gets wrong here; [`docs/CONTRIBUTING.md`][contributing] is the detailed guide and [`docs/ARCHITECTURE.md`][architecture] the description of current behavior.

## Repository tasks

| Task                                         | Command                      |
| -------------------------------------------- | ---------------------------- |
| Install dependencies                         | `pnpm install`               |
| Rebuild `main.js` on change                  | `pnpm run dev`               |
| Type check, lint, test, build, release check | `pnpm run check`             |
| Unit tests only                              | `pnpm run test`              |
| Acceptance tests in Obsidian (after build)   | `pnpm run test:e2e`          |
| Set a new version (edits files only)         | `pnpm run bump <x.y.z>`      |
| Full gate before a commit                    | `pre-commit run --all-files` |

Run the full gate before every commit and run it again after a hook modifies files, until two runs in a row are clean.

## Conventions

- Edit this file, `docs/AGENTS.md`. The root `AGENTS.md` is a symbolic link to it.
- pnpm is the only package manager; `pnpm-lock.yaml` is the only lockfile. Do not add a `package-lock.json`.
- Commits are Conventional Commits: a header, objective bullet points of the changes, one paragraph giving the reason, and footers only for `Fixes #<issue>`, `Closes #<issue>` and `BREAKING CHANGE:`. Lines wrap at 72 columns, and no message carries an AI co-author trailer. The scopes are listed in `docs/CONTRIBUTING.md`.
- Commit locally as you go. Never push, tag, release or publish without explicit authorization for that act.
- There is no semantic-release and no `.releaserc`. Versions are set with `pnpm run bump`, and a release is a manually pushed tag - see `docs/CONTRIBUTING.md`. Do not use `npm version`/`pnpm version`, which tag as a side effect.
- Ask before adding any dependency, with its version, license, transitive cost and the standard-library or Obsidian API alternative. Everything is bundled into `main.js`; nothing may load at runtime from elsewhere.
- Documents describe the project as it is. Maintainer history and decision narratives do not belong in this repository. Behavior and its documentation change in the same commit; unverified behavior goes to `docs/TODO.md`.
- Repository Markdown uses ordinary or reference-style links and GitHub alerts, never Obsidian wikilinks or callouts.
- American English throughout. UI text uses sentence case.

## Obsidian rules that apply here

- `manifest.json` `id` is `interface-toolkit` and never changes. Command IDs are stable once released.
- Keep `minAppVersion` at or above the newest `@since` of every API used, and update `versions.json` with it.
- `main.ts` holds plugin lifecycle only. Each feature is provided by a module: a child `Component` under `src/modules/`. Disabling a feature unloads its module, so every listener, timer and DOM change must be registered with `register*`, `registerEvent` or undone in `onunload`.
- The plugin never writes to notes and never makes network requests. It reads the metadata cache and vault files, and writes only its own `data.json`.
- No polling and no document-wide `MutationObserver`. React to workspace, vault and metadata-cache events, and touch only the open Markdown tabs.
- Undocumented Obsidian internals are reached only through the small adapters in `src/modules/*/internals.ts`, which check the shape they use and fail harmlessly. Re-verify them against a real Obsidian build when changing them.
- Pure logic (resolution, settings normalization, paths) must not import `obsidian` at runtime - the `obsidian` package has no runtime code, so Vitest cannot load it. Type-only imports are fine.
- No Node.js or Electron APIs: `isDesktopOnly` is `false`.
- A change to behavior in Obsidian comes with a check in `tests/e2e/`, and `pnpm run test:e2e` must pass. The harness may only create vaults under `build/e2e/`; it must never open an existing vault.

## Security review rules

- No network calls, remote images, telemetry or credentials, and no code evaluated from strings.
- Images come only from files inside the vault, resolved through Obsidian's own link and path resolution.
- Fixtures are synthetic. Nothing from the gitignored `secrets/` directory is quoted in commits or issues.

## Layout

| Path                 | Holds                                                             |
| -------------------- | ----------------------------------------------------------------- |
| `src/`               | Plugin sources; `main.ts` is the entry point bundled to `main.js` |
| `tests/`             | Vitest unit tests for the pure modules                            |
| `tests/e2e/`         | Acceptance tests in a headless Obsidian (`pnpm run test:e2e`)     |
| `scripts/`           | Build, version-bump and release-check tooling                     |
| `docs/`              | Repository documents                                              |
| `.github/linters/`   | markdownlint, typos, gitleaks and zizmor configuration            |
| `.github/workflows/` | `testing.yaml` (every push) and `release.yaml` (tag push)         |
| `styles.css`         | Plugin stylesheet, shipped as a release asset                     |

<!-- File references -->

[contributing]: CONTRIBUTING.md
[architecture]: ARCHITECTURE.md
