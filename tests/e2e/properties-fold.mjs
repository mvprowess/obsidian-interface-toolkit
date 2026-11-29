// Properties folding in a running Obsidian: opening, manual expansion, mode
// switches, panes, new notes, restarts and listener cleanup.

import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { note } from './fixtures.mjs';
import { enablePlugin, launch, makeVault } from './obsidian.mjs';

// Runs in the app window before each step.
const HELPERS = `
	const leafFor = (path) => app.workspace.getLeavesOfType('markdown').find((l) => l.view.file?.path === path);
	const state = (leaf) => {
		const editor = leaf.view.metadataEditor;
		return {
			collapsed: editor.collapsed,
			cls: editor.containerEl.classList.contains('is-collapsed'),
			mode: leaf.view.getMode(),
			connected: editor.containerEl.isConnected,
		};
	};
	const settle = (ms = 400) => new Promise((r) => setTimeout(r, ms));
	const setMode = async (leaf, mode) => {
		const vs = leaf.getViewState();
		await leaf.setViewState({ ...vs, state: { ...vs.state, mode } });
		await settle();
	};
`;

const NOTES = {
	'A.md': note('tags:\n  - test\nstatus: draft', 'A'),
	'B.md': note('tags:\n  - test\nstatus: draft', 'B'),
	'C.md': '# C\n\nNo frontmatter.\n',
	'D.md': note('status: draft', 'D'),
	'E.md': note('status: draft', 'E'),
	'F.md': note('status: draft', 'F'),
};

export async function run({ binary, check, mobile }) {
	const { vault, profile } = makeVault('properties-fold', NOTES);
	const before = Object.fromEntries(Object.keys(NOTES).map((p) => [p, readFileSync(join(vault, p), 'utf8')]));
	const app = await launch(binary, profile, { mobile });
	const step = (body) => app.evaluate(`${HELPERS}\n${body}`);
	let r;

	try {
		r = await step(`
			await app.workspace.getLeaf(false).openFile(app.vault.getFileByPath('A.md'));
			await settle();
			return state(leafFor('A.md'));`);
		check('baseline: without the plugin a note opens expanded', r.collapsed === false, JSON.stringify(r));

		await enablePlugin(app.evaluate);
		r = await step(`return state(leafFor('A.md'));`);
		check('enabling the plugin folds the open note', r.collapsed && r.cls, JSON.stringify(r));

		r = await step(`
			await leafFor('A.md').openFile(app.vault.getFileByPath('B.md'));
			await settle();
			return state(leafFor('B.md'));`);
		check('opening another note in the tab folds it', r.collapsed, JSON.stringify(r));

		r = await step(`
			const leaf = leafFor('B.md');
			leaf.view.metadataEditor.headingEl.click();
			await settle();
			return state(leaf);`);
		check('selecting the Properties header expands them', r.collapsed === false, JSON.stringify(r));

		r = await step(`
			const leaf = leafFor('B.md');
			app.workspace.trigger('layout-change');
			app.workspace.setActiveLeaf(leaf, { focus: true });
			leaf.view.editor.replaceRange('typed ', { line: 8, ch: 0 });
			await settle();
			app.workspace.trigger('layout-change');
			await settle();
			return state(leaf);`);
		check('typing, focus and layout changes keep the expansion', r.collapsed === false, JSON.stringify(r));

		r = await step(`
			const leaf = leafFor('B.md');
			await setMode(leaf, 'preview');
			const reading = state(leaf);
			await setMode(leaf, 'source');
			return [reading, state(leaf)];`);
		check('reading view keeps the expansion', r[0].mode === 'preview' && !r[0].collapsed, JSON.stringify(r[0]));
		check('returning to Live Preview keeps the expansion', r[1].mode === 'source' && !r[1].collapsed, JSON.stringify(r[1]));

		if (!mobile) {
			// Phones have no splits.
			r = await step(`
				const split = app.workspace.getLeaf('split');
				await split.openFile(app.vault.getFileByPath('D.md'));
				app.workspace.setActiveLeaf(split, { focus: true });
				await settle();
				return { d: state(leafFor('D.md')), b: state(leafFor('B.md')) };`);
			check('a note opened in a split is folded', r.d.collapsed, JSON.stringify(r.d));
			check('the expanded note in the other pane is left alone', r.b.collapsed === false, JSON.stringify(r.b));
		}

		r = await step(`
			const leaf = app.workspace.getLeaf('tab');
			await leaf.openFile(app.vault.getFileByPath('F.md'), { state: { mode: 'preview' } });
			await settle();
			return state(leaf);`);
		check('a note opened in reading view is folded', r.mode === 'preview' && r.collapsed && r.cls, JSON.stringify(r));

		r = await step(`
			const leaf = leafFor('B.md');
			await leaf.openFile(app.vault.getFileByPath('C.md'));
			await settle();
			await leaf.openFile(app.vault.getFileByPath('B.md'));
			await settle();
			return state(leaf);`);
		check('coming back to a note folds it again', r.collapsed, JSON.stringify(r));

		r = await step(`
			const leaf = leafFor('B.md');
			leaf.view.metadataEditor.headingEl.click();
			await settle();
			await app.fileManager.renameFile(leaf.view.file, 'B renamed.md');
			await settle();
			const renamed = state(leaf);
			await app.fileManager.renameFile(leaf.view.file, 'B.md');
			await settle();
			return renamed;`);
		check('renaming the open, expanded note keeps it expanded', r.collapsed === false, JSON.stringify(r));

		r = await step(`
			const file = await app.vault.create('New note.md', '---\\nstatus: new\\n---\\n');
			const leaf = app.workspace.getLeaf('tab');
			await leaf.openFile(file);
			await settle();
			const first = state(leaf);
			await leaf.openFile(app.vault.getFileByPath('C.md'));
			await settle();
			await leaf.openFile(file);
			await settle();
			return { first, again: state(leaf) };`);
		check('a new note opens expanded the first time', r.first.collapsed === false, JSON.stringify(r.first));
		check('the new note folds on its next open', r.again.collapsed, JSON.stringify(r.again));

		r = await step(`
			const count = () => ['layout-change', 'file-open'].map((n) => (app.workspace._[n] || []).length).join('/')
				+ ' ' + (app.vault._['create'] || []).length;
			const start = count();
			for (let i = 0; i < 3; i++) {
				await app.plugins.disablePlugin('interface-toolkit');
				await app.plugins.enablePlugin('interface-toolkit');
			}
			await settle();
			const cycled = count();
			await app.plugins.disablePlugin('interface-toolkit');
			const off = count();
			await app.plugins.enablePlugin('interface-toolkit');
			await settle();
			return { start, cycled, off };`);
		check('plugin reloads do not add listeners', r.start === r.cycled, JSON.stringify(r));
		check('disabling the plugin removes its listeners', r.off !== r.start, JSON.stringify(r));

		r = await step(`
			const plugin = app.plugins.plugins['interface-toolkit'];
			const count = () => (app.workspace._['layout-change'] || []).length;
			const on = count();
			plugin.settings.propertiesFold.enabled = false;
			await plugin.saveSettings();
			plugin.applyModules();
			const off = count();
			const leaf = app.workspace.getLeaf('tab');
			await leaf.openFile(app.vault.getFileByPath('E.md'));
			await settle();
			const e = state(leaf);
			plugin.settings.propertiesFold.enabled = true;
			await plugin.saveSettings();
			plugin.applyModules();
			await settle();
			return { on, off, e, after: state(leaf) };`);
		check('disabling the feature removes its listeners', r.off < r.on, JSON.stringify(r));
		check('with the feature disabled a note opens expanded', r.e.collapsed === false, JSON.stringify(r.e));
		check('re-enabling the feature folds open notes it has not handled', r.after.collapsed, JSON.stringify(r.after));

		await app.evaluate('await app.workspace.saveLayout(); return true;');
		const errors = app.logs.filter((l) => /error|exception/i.test(l));
		check('no errors in the console', errors.length === 0, errors.slice(0, 5).join(' | '));
	} finally {
		await app.close();
	}

	// Restart with the saved workspace. Skipped under phone emulation: the
	// emulation switch persists in the profile and races with restoring the
	// phone workspace, so the restored tabs are not reliable there.
	if (mobile) {
		console.log('      skipped under phone emulation: restart checks');
	} else {
		await restartChecks(binary, profile, check);
	}

	const changed = Object.keys(before).filter((p) => before[p] !== readFileSync(join(vault, p), 'utf8'));
	// B.md is edited on purpose by the typing check.
	check('no note changed except the deliberate edit', changed.length === 1 && changed[0] === 'B.md', changed.join(', '));
}

async function restartChecks(binary, profile, check) {
	const app = await launch(binary, profile);
	let r;
	const restart = (body) => app.evaluate(`${HELPERS}\n${body}`);
	try {
		// Wait for the saved workspace instead of guessing a delay.
		r = await restart(`
			const restored = () => app.workspace.getLeavesOfType('markdown')
				.filter((l) => l.view.file && l.view.metadataEditor && l.view.metadataEditor.containerEl.isConnected);
			for (let i = 0; i < 40 && restored().length === 0; i++) await settle(250);
			await settle();
			return restored().map((l) => ({ path: l.view.file.path, ...state(l) }));`);
		check('notes restored on startup are folded', r.length > 0 && r.every((x) => x.collapsed), JSON.stringify(r));

		r = await restart(`
			const deferred = app.workspace.getLeavesOfType('markdown').filter((l) => l.isDeferred);
			if (deferred.length === 0) return { deferred: 0 };
			const leaf = deferred[0];
			app.workspace.setActiveLeaf(leaf, { focus: true });
			await leaf.loadIfDeferred();
			await settle();
			return { deferred: deferred.length, after: state(leaf) };`);
		if (r.deferred > 0) check('a deferred background tab is folded when it loads', r.after.collapsed, JSON.stringify(r));
	} finally {
		await app.close();
	}
}
