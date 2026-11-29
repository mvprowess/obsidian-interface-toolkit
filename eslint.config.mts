// Origin: obsidianmd/obsidian-sample-plugin, `eslint.config.mts`. The official
// Obsidian rule set is unchanged; the ignores, the Node.js tooling override
// and the settings-tab exception are additions. See "Files from the sample
// plugin" in docs/CONTRIBUTING.md.
//
// ESLint stays at the repository root rather than in .github/linters/: editor
// integrations and a bare `eslint .` discover the flat config only here, and
// the official Obsidian review rules must apply to every invocation.
import obsidianmd from 'eslint-plugin-obsidianmd';
import globals from 'globals';
import { globalIgnores, defineConfig } from 'eslint/config';

export default defineConfig(
	globalIgnores([
		'node_modules',
		'dist',
		'build',
		'coverage',
		'versions.json',
		'main.js',
		'package.json',
		'pnpm-lock.yaml',
		'tsconfig.json',
	]),
	{
		languageOptions: {
			globals: {
				...globals.browser,
			},
			parserOptions: {
				projectService: {
					// JavaScript tooling outside tsconfig.json is linted through
					// the default project; the count is raised to cover it all.
					allowDefaultProject: ['eslint.config.mts', 'manifest.json', 'scripts/*.mjs', 'tests/e2e/*.mjs'],
					maximumDefaultProjectFileMatchCount_THIS_WILL_SLOW_DOWN_LINTING: 16,
				},
				tsconfigRootDir: import.meta.dirname,
				extraFileExtensions: ['.json'],
			},
		},
	},
	...obsidianmd.configs.recommended,
	{
		// Repository tooling and the e2e harness run under Node.js, not
		// inside Obsidian, and report to the terminal.
		files: ['scripts/**/*.mjs', 'tests/e2e/**/*.mjs'],
		languageOptions: {
			globals: {
				...globals.node,
			},
		},
		rules: {
			'no-console': 'off',
			'obsidianmd/rule-custom-message': 'off',
			// requestUrl exists only inside Obsidian; Node.js has fetch.
			'no-restricted-globals': 'off',
		},
	},
	{
		// The settings tab renders imperatively with display() so the plugin
		// keeps working on Obsidian releases older than the declarative
		// settings API (1.13.0), which manifest.json minAppVersion allows.
		files: ['src/settings/tab.ts'],
		rules: {
			'obsidianmd/settings-tab/prefer-setting-definitions': 'off',
		},
	},
);
