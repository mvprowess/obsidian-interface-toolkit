// Origin: obsidianmd/obsidian-sample-plugin, `version-bump.mjs`.
// Rewritten: the sample ran as an npm `version` hook, which also tags; this
// takes the version as an argument and only edits files. See "Files from the
// sample plugin" in docs/CONTRIBUTING.md.
//
// Sets the plugin version in package.json and manifest.json and records the
// version's minimum Obsidian version in versions.json.
//
// Usage: pnpm run bump <x.y.z>
//
// This only edits files. It never commits or tags: the release tag is created
// by hand once the bump commit has been reviewed, as docs/CONTRIBUTING.md
// describes.

import { readFileSync, writeFileSync } from 'node:fs';
import process from 'node:process';

const SEMVER = /^\d+\.\d+\.\d+$/;

const version = process.argv[2];
if (!version || !SEMVER.test(version)) {
	console.error('usage: pnpm run bump <x.y.z>');
	process.exit(1);
}

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const writeJson = (path, value, indent) => writeFileSync(path, `${JSON.stringify(value, null, indent)}\n`);

const pkg = readJson('package.json');
const manifest = readJson('manifest.json');
const versions = readJson('versions.json');

pkg.version = version;
manifest.version = version;
// An existing entry is kept: a published version's minimum app version is part
// of the community directory's record and must not change after release.
if (!(version in versions)) {
	versions[version] = manifest.minAppVersion;
}

writeJson('package.json', pkg, '\t');
writeJson('manifest.json', manifest, '\t');
writeJson('versions.json', versions, '\t');

console.log(`version ${version}, minAppVersion ${versions[version]}`);
