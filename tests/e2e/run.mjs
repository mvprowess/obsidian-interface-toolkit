// Acceptance tests in a running Obsidian. See docs/CONTRIBUTING.md.
//
// Usage: pnpm run test:e2e [--suite <name>] [--theme <name>] [--mobile]
//
//   --suite   run one suite: properties-fold or banners (default: all)
//   --theme   apply a pinned community theme, e.g. Minimal
//   --mobile  run under Obsidian's phone emulation
//
// Builds nothing itself: run `pnpm run build` first, so the tests exercise the
// same main.js a release ships.

import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import process from 'node:process';
import { parseArgs } from 'node:util';
import * as banners from './banners.mjs';
import { ensureObsidian, ensureTheme, makeChecker, OBSIDIAN, WORK } from './obsidian.mjs';
import * as propertiesFold from './properties-fold.mjs';

const SUITES = { 'properties-fold': propertiesFold, banners };

const { values } = parseArgs({
	options: {
		suite: { type: 'string' },
		theme: { type: 'string' },
		mobile: { type: 'boolean', default: false },
	},
});

const selected = values.suite === undefined ? Object.keys(SUITES) : [values.suite];
for (const name of selected) {
	if (!(name in SUITES)) {
		console.error(`unknown suite ${name}; known: ${Object.keys(SUITES).join(', ')}`);
		process.exit(2);
	}
}

const binary = await ensureObsidian();
const theme = values.theme === undefined ? null : { name: values.theme, dir: await ensureTheme(values.theme) };
const screenshots = join(WORK, 'screenshots');
mkdirSync(screenshots, { recursive: true });
const screenshot = (file, data) => writeFileSync(join(screenshots, file), data);

console.log(
	`Obsidian ${OBSIDIAN.version}, theme ${theme?.name ?? 'default'}${values.mobile ? ', phone emulation' : ''}`,
);
const results = [];
for (const name of selected) {
	console.log(`\n${name}`);
	const { check, results: suiteResults } = makeChecker(name);
	try {
		await SUITES[name].run({ binary, check, theme, mobile: values.mobile, screenshot });
	} catch (error) {
		check('suite completed', false, error instanceof Error ? (error.stack ?? error.message) : String(error));
	}
	results.push(...suiteResults);
}

const failed = results.filter((r) => !r.ok);
console.log(`\n${results.length - failed.length}/${results.length} checks passed; screenshots in ${screenshots}`);
process.exit(failed.length === 0 ? 0 : 1);
