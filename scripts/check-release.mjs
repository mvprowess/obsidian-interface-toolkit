// Checks that the release metadata agrees with itself and, after a build, that
// the distributable files exist.
//
// Usage: node scripts/check-release.mjs [tag]
//
// With a tag (the release workflow passes the pushed one), the tag must equal
// the manifest version exactly - Obsidian looks releases up by that version and
// does not accept a leading "v".

import { existsSync, readFileSync } from 'node:fs';
import process from 'node:process';

const SEMVER = /^\d+\.\d+\.\d+$/;
const ID = /^[a-z0-9-]+$/;
const DIST_FILES = ['main.js', 'manifest.json', 'styles.css'];

const readJson = (path) => JSON.parse(readFileSync(path, 'utf8'));
const errors = [];
const check = (condition, message) => {
	if (!condition) errors.push(message);
};

const pkg = readJson('package.json');
const manifest = readJson('manifest.json');
const versions = readJson('versions.json');
const tag = process.argv[2];

check(SEMVER.test(manifest.version), `manifest version "${manifest.version}" is not x.y.z`);
check(SEMVER.test(manifest.minAppVersion), `minAppVersion "${manifest.minAppVersion}" is not x.y.z`);
check(pkg.version === manifest.version, `package.json ${pkg.version} != manifest.json ${manifest.version}`);
check(
	versions[manifest.version] === manifest.minAppVersion,
	`versions.json maps ${manifest.version} to ${versions[manifest.version]}, manifest says ${manifest.minAppVersion}`,
);
check(ID.test(manifest.id) && !manifest.id.includes('obsidian'), `manifest id "${manifest.id}" is not allowed`);
check(!/plugin$/i.test(manifest.id), `manifest id "${manifest.id}" ends with "plugin"`);
if (tag !== undefined) {
	check(tag === manifest.version, `tag "${tag}" != manifest version "${manifest.version}"`);
}
for (const file of DIST_FILES) {
	check(existsSync(file), `${file} is missing - run pnpm run build first`);
}

if (errors.length > 0) {
	for (const error of errors) console.error(`release check: ${error}`);
	process.exit(1);
}
console.log(`release check: ${manifest.id} ${manifest.version} (minAppVersion ${manifest.minAppVersion}) ok`);
