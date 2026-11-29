# `obsidian-interface-toolkit` Contributing Guidelines

How to build, test and change Interface Toolkit. Read the [Architecture][architecture] for how the plugin is put together.

## 🧰 Prerequisites

- [Node.js][nodejs] 22.12 or newer - Vitest does not run on older releases.
- [pnpm][pnpm] 10, the version named in `package.json` `packageManager`. It is the only package manager; `pnpm-lock.yaml` is the only lockfile.
- [pre-commit][precommit] and [Bun][bun], for the hooks every commit runs. Bun runs Prettier.
- An Obsidian installation and a disposable test vault for acceptance testing. Do not test against a vault whose notes matter.

## 🗂️ Repository Layout

| Path                 | Holds                                                                                  |
| -------------------- | -------------------------------------------------------------------------------------- |
| `src/main.ts`        | Plugin lifecycle: settings, the settings tab, starting and stopping modules            |
| `src/modules/`       | One directory per module; each module is an Obsidian `Component` providing one feature |
| `src/settings/`      | The settings model with its normalization, and the settings tab                        |
| `src/utils/`         | Small pure helpers shared by modules                                                   |
| `tests/`             | Vitest unit tests for the modules that do not depend on the running app                |
| `tests/e2e/`         | Acceptance tests that run the plugin in a headless Obsidian                            |
| `scripts/`           | `build.mjs` (esbuild), `version-bump.mjs`, `check-release.mjs`                         |
| `styles.css`         | The plugin stylesheet                                                                  |
| `manifest.json`      | Plugin identity and version, read by Obsidian                                          |
| `versions.json`      | Each released version's minimum Obsidian version, read by the community directory      |
| `eslint.config.mts`  | ESLint with `eslint-plugin-obsidianmd`, kept at the root where ESLint discovers it     |
| `.github/linters/`   | markdownlint, typos, gitleaks and zizmor configuration                                 |
| `.github/workflows/` | `testing.yaml` and `release.yaml`                                                      |

### Files from the sample plugin

The repository started from [`obsidianmd/obsidian-sample-plugin`][sample_plugin] and was rearranged to this layout. The table maps every file of the sample to what became of it, so that changes to the upstream template can be compared and carried over.

Files that allow comments also name their origin in a header comment; `manifest.json` and `versions.json` cannot, because Obsidian reads them as strict JSON.

| Sample file                     | Here                             | What changed                                                         |
| ------------------------------- | -------------------------------- | -------------------------------------------------------------------- |
| `.editorconfig`                 | `.editorconfig`                  | A Markdown and YAML section added                                    |
| `.github/workflows/lint.yml`    | `.github/workflows/testing.yaml` | pnpm, pre-commit, pinned actions, Node.js 22 and 24, the e2e job     |
| `.github/workflows/release.yml` | `.github/workflows/release.yaml` | pnpm, pinned actions, no dependency cache, the release check         |
| `.gitignore`                    | `.gitignore`                     | Merged into the repository layout template, root patterns anchored   |
| `.npmrc`                        | Removed                          | Only set npm's tag prefix for `npm version`, which is not used       |
| `AGENTS.md`                     | `docs/AGENTS.md`, root symlink   | Rewritten for this repository; the applicable Obsidian guidance kept |
| `LICENSE`                       | `LICENSE`                        | Replaced by the MIT License                                          |
| `README.md`                     | `README.md`                      | Rewritten                                                            |
| `esbuild.config.mjs`            | `scripts/build.mjs`              | Moved; the bundling settings are unchanged                           |
| `eslint.config.mts`             | `eslint.config.mts`              | Rule set unchanged; ignores and overrides for tooling added          |
| `manifest.json`                 | `manifest.json`                  | This plugin's identity                                               |
| `package-lock.json`             | `pnpm-lock.yaml`                 | Replaced: pnpm is the package manager                                |
| `package.json`                  | `package.json`                   | Scripts for pnpm, typecheck, test, check and bump; Vitest added      |
| `src/main.ts`                   | `src/main.ts`                    | Rewritten: lifecycle only, modules under `src/modules/`              |
| `src/settings.ts`               | `src/settings/`                  | Rewritten: settings model, normalization and tab                     |
| `styles.css`                    | `styles.css`                     | Rewritten                                                            |
| `tsconfig.json`                 | `tsconfig.json`                  | Bundler module resolution, `noEmit`, `tests/` included               |
| `version-bump.mjs`              | `scripts/version-bump.mjs`       | Rewritten: takes the version as an argument and never tags           |
| `versions.json`                 | `versions.json`                  | Same format                                                          |

## ⚒️ Building and Testing

```shell
pnpm install          # dependencies
pnpm run dev          # rebuild main.js on every change, with an inline source map
pnpm run build        # type check, then a minified production main.js
pnpm run test         # Vitest unit tests
pnpm run lint         # ESLint with the official Obsidian review rules
pnpm run check        # all of the above plus the release metadata check
```

Before committing, run `pre-commit run --all-files`, and run it again after a hook modifies files until two runs in a row are clean. The `plugin-check` hook runs `pnpm run check`, so the gate covers the code as well as formatting.

### Unit tests

Unit tests cover the modules with real decision logic and no dependency on the running app: settings normalization, folder paths and banner resolution. They import no runtime code from `obsidian`; app objects are replaced by plain functions passed in by the caller.

### Acceptance tests in Obsidian

Behavior that depends on Obsidian itself - workspace events, the Properties editor, rendering in reading view and Live Preview - is tested in the real app by the harness in `tests/e2e/`.

It downloads the official Linux x64 build of Obsidian (version and SHA-256 pinned in `tests/e2e/obsidian.mjs`; a download that does not match is refused), starts it headless on a generated, disposable vault with an isolated profile, and drives it over the Chrome DevTools Protocol. It never opens an existing vault or reads your Obsidian settings.

```shell
pnpm run build                        # the suites test the built main.js
pnpm run test:e2e                     # all suites, default theme
pnpm run test:e2e --theme Minimal     # with the pinned Minimal release
pnpm run test:e2e --mobile            # under Obsidian's phone emulation
pnpm run test:e2e --suite banners     # one suite: properties-fold or banners
```

Downloads, vaults and screenshots go to `build/e2e/`. The checks assert on the app's state and DOM; the screenshots are for a person to look at. Under `--mobile` the restart checks are skipped, because the emulation switch persists in the profile and makes restored tabs unreliable.

Obsidian needs the NSS libraries (`libnss3`). Install them with `sudo apt-get install libnss3`, or without root:

```shell
apt-get download libnspr4 libnss3 && for d in *.deb; do dpkg-deb -x "$d" nss; done
export OBSIDIAN_LD_LIBRARY_PATH="$PWD/nss/usr/lib/x86_64-linux-gnu"
```

The Testing workflow runs the suites in three variants - default theme, Minimal and phone emulation - and keeps the screenshots as a workflow artifact for 14 days.

To move to a newer Obsidian or Minimal release, update the version, URL and digest together in `tests/e2e/obsidian.mjs` (GitHub shows each release asset's SHA-256) and run all three variants.

### Manual testing in a vault

Before a release, and for anything the harness does not cover - real devices, other themes, your own workflow:

1. Run `pnpm run build`.
2. Copy `main.js`, `manifest.json` and `styles.css` to `<test vault>/.obsidian/plugins/interface-toolkit/`, or symlink the folder to this repository.
3. Reload Obsidian, then enable **Interface Toolkit** in **Settings → Community plugins**.
4. Walk through the behavior described in the [Architecture][architecture] for the feature being changed, in both reading view and Live Preview, with the default theme and with any theme the change targets.

The scenarios that have not yet been checked in a real app are listed in the [TODO][todo].

## ℹ️ Commit Message Format

Commits follow [Conventional Commits][conventional_commits], with one addition: the body opens with objective bullet points. Every line wraps at 72 columns.

```text
<type>(<scope>): <summary>

- <objective change>
- <objective change>

<one objective paragraph: why the change was needed>

Fixes #<issue>
BREAKING CHANGE: <what breaks and how to migrate>
```

### Header

The type is lowercase, the summary imperative and lowercase, with no trailing period.

| Type       | Use                                  |
| ---------- | ------------------------------------ |
| `feat`     | A new feature                        |
| `fix`      | A bug fix                            |
| `docs`     | Documentation only                   |
| `refactor` | A change that neither fixes nor adds |
| `test`     | Tests only                           |
| `build`    | The build system or dependencies     |
| `ci`       | The CI configuration                 |
| `chore`    | Anything else                        |

Types describe the change; they do not trigger releases. Split mixed work into separate commits.

### Scopes

| Scope        | Covers                                                       |
| ------------ | ------------------------------------------------------------ |
| `properties` | The Properties folding feature                               |
| `banners`    | The banner feature                                           |
| `settings`   | The settings model, normalization and settings tab           |
| `core`       | Plugin lifecycle in `main.ts` and shared types and utilities |
| `e2e`        | The acceptance test harness and suites in `tests/e2e/`       |
| `build`      | esbuild, TypeScript, package and lockfile configuration      |
| `release`    | Version bumping, release checks and the release workflow     |
| `ci`         | The testing workflow, pre-commit and linter configuration    |
| `docs`       | Repository documents                                         |

### Body

Required for every type except `docs`. The bullets state what changed; the closing paragraph states why. Neither narrates how the change was found.

### Footer

Footers hold only `Fixes #<issue>` and `Closes #<issue>` references and `BREAKING CHANGE: <what breaks and how to migrate>`.

## 📦 Releasing

> [!IMPORTANT]
> Releases are manual. There is no semantic-release, no `.releaserc` and no release triggered by commit messages. A release happens only when a maintainer pushes a version tag.

Obsidian finds a release by the tag equal to `manifest.json` `version`, without a `v` prefix, and downloads `main.js`, `manifest.json` and `styles.css` attached to it as individual assets. The community directory reads `versions.json` to offer each user the newest version their Obsidian supports.

1. Choose the version. While the plugin is `0.x`, any release may change behavior.
2. If the release uses a newer Obsidian API, raise `minAppVersion` in `manifest.json` first.
3. Run `pnpm run bump <x.y.z>`. It sets the version in `package.json` and `manifest.json` and maps it to `minAppVersion` in `versions.json`. It neither commits nor tags.
4. Run `pre-commit run --all-files`, then commit: `chore(release): set version <x.y.z>`.
5. Tag the commit with the bare version and push the tag: `git tag <x.y.z> && git push origin <x.y.z>`.
6. The Release workflow builds the plugin, runs `scripts/check-release.mjs` against the tag, attests `main.js` and `styles.css`, and creates a **draft** GitHub release with the three assets.
7. Review the draft - assets present, notes written - and publish it on GitHub.

Submitting the plugin to, or updating it in, the community directory is a separate manual step through [`obsidianmd/obsidian-releases`][obsidian_releases].

## ✅ How to Contribute

1. Open an issue describing the problem before a large change.
2. Fork the repository and create a branch for one logical unit of work.
3. Make the change, update the documentation in the same commit, and run the checks above.
4. Open a pull request whose title is a valid commit header. Add commits rather than force-pushing while it is under review.

<!-- File references -->

[architecture]: ARCHITECTURE.md
[todo]: TODO.md

<!-- Third-party -->

[nodejs]: https://nodejs.org/
[pnpm]: https://pnpm.io/
[precommit]: https://pre-commit.com/
[bun]: https://bun.sh/
[conventional_commits]: https://www.conventionalcommits.org/en/v1.0.0/
[sample_plugin]: https://github.com/obsidianmd/obsidian-sample-plugin
[obsidian_releases]: https://github.com/obsidianmd/obsidian-releases
