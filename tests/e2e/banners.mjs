// Banners in a running Obsidian: selection and precedence, failure handling,
// rendering in both modes, live changes, asset renames and deletion, settings
// and cleanup.

import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { IMAGES, note } from './fixtures.mjs';
import { applyTheme, enablePlugin, launch, makeVault } from './obsidian.mjs';

// Runs in the app window before each step.
const HELPERS = `
	const settle = (ms = 400) => new Promise((r) => setTimeout(r, ms));
	const leafFor = (path) => app.workspace.getLeavesOfType('markdown').find((l) => l.view.file?.path === path);
	const info = (leaf) => {
		const view = leaf.view;
		const all = view.containerEl.querySelectorAll('.interface-toolkit-banner');
		const el = all[0];
		const src = el?.querySelector('img')?.getAttribute('src') ?? null;
		return {
			count: all.length,
			image: src ? decodeURIComponent(src).replace(/^.*\\/vault\\//, '').replace(/\\?.*$/, '') : null,
			beforeTitle: !!el && el.nextElementSibling === view.inlineTitleEl,
			broken: !!el?.classList.contains('is-broken'),
			visible: !!el && el.offsetHeight > 0,
			height: el?.offsetHeight ?? 0,
			mode: view.getMode(),
		};
	};
	const open = async (path, mode) => {
		const leaf = app.workspace.getMostRecentLeaf();
		await leaf.openFile(app.vault.getFileByPath(path), mode ? { state: { mode } } : undefined);
		await settle();
		return info(leaf);
	};
	const setMode = async (leaf, mode) => {
		const vs = leaf.getViewState();
		await leaf.setViewState({ ...vs, state: { ...vs.state, mode } });
		await settle();
	};
`;

const NOTES = {
	'Areas/In area.md': note('status: a', 'In area'),
	'Areas/Sub/Nested.md': note('status: a', 'Nested'),
	'Areas/Work/Work note.md': note('status: w', 'Work note'),
	'Areas/Work/Team/Team note.md': note('status: t', 'Team note'),
	'Projects/Project note.md': note('status: p', 'Project note'),
	'Projects/Old/Old note.md': note('status: o', 'Old note'),
	'Areas/Wikilink override.md': note('banner: "[[own.png]]"', 'Wikilink override'),
	'Areas/Path override.md': note('banner: Assets/own.png', 'Path override'),
	'Areas/Opt out.md': note('banner: false', 'Opt out'),
	'Areas/Empty value.md': note('banner:', 'Empty value'),
	'Areas/Missing image.md': note('banner: "[[missing.png]]"', 'Missing image'),
	'Areas/Remote.md': note('banner: https://example.com/a.png', 'Remote'),
	'Areas/Unquoted.md': note('banner: [[own.png]]', 'Unquoted'),
	'Areas/Not image.md': note('banner: "[[Plain.md]]"', 'Not image'),
	'Areas/Broken file.md': note('banner: Assets/broken.png', 'Broken file'),
	'Plain.md': '# Plain\n\nNo frontmatter, root folder.\n',
	'Root note.md': note('status: r', 'Root note'),
	'Live edit.md': note('status: x', 'Live edit'),
};

const FILES = {
	...NOTES,
	'Assets/areas.png': IMAGES.teal,
	'Assets/work.png': IMAGES.yellow,
	'Assets/own.png': IMAGES.purple,
	'Assets/root.png': IMAGES.green,
	'Assets/broken.png': 'not a png',
};

const SETTINGS = {
	banners: {
		folders: [
			{ folder: 'Areas', image: 'Assets/areas.png', includeSubfolders: true },
			{ folder: 'Areas/Work', image: 'Assets/work.png', includeSubfolders: false },
			{ folder: 'Projects', image: 'Assets/areas.png', includeSubfolders: false },
		],
	},
};

export async function run({ binary, check, theme, mobile, screenshot }) {
	const name = ['banners', theme?.name, mobile ? 'mobile' : null].filter(Boolean).join('-');
	const { vault, profile } = makeVault(name, FILES, { theme, data: SETTINGS, app: { alwaysUpdateLinks: true } });
	// The test renames Areas/Work; read notes from wherever they are now.
	const current = (p) => (existsSync(join(vault, 'Areas/Job')) ? p.replace(/^Areas\/Work\//, 'Areas/Job/') : p);
	const snapshot = () => Object.fromEntries(Object.keys(NOTES).map((p) => [p, readFileSync(join(vault, current(p)), 'utf8')]));
	const before = snapshot();

	const app = await launch(binary, profile, { mobile });
	const step = (body) => app.evaluate(`${HELPERS}\n${body}`);
	const shot = async (label) => {
		const response = await app.send('Page.captureScreenshot', { format: 'png' });
		if (response.result?.data) screenshot(`${name}-${label}.png`, Buffer.from(response.result.data, 'base64'));
	};
	let r;

	try {
		if (theme) await applyTheme(app.evaluate, theme.name);
		await enablePlugin(app.evaluate);
		// The headless window is tiny by default; give screenshots a desktop or phone size.
		await app.send(
			'Emulation.setDeviceMetricsOverride',
			mobile ? { width: 390, height: 844, deviceScaleFactor: 1, mobile: true } : { width: 1200, height: 800, deviceScaleFactor: 1, mobile: false },
		);

		const expectImage = async (path, image, label) => {
			r = await step(`return await open(${JSON.stringify(path)});`);
			const ok = image === null ? r.count === 0 : r.count === 1 && r.image === image && r.beforeTitle && r.visible;
			check(label, ok, JSON.stringify(r));
		};

		await expectImage('Areas/In area.md', 'Assets/areas.png', 'a folder default applies to a note in the folder');
		await shot('live-preview');
		await expectImage('Areas/Sub/Nested.md', 'Assets/areas.png', 'an inheriting folder default applies to subfolders');
		await expectImage('Areas/Work/Work note.md', 'Assets/work.png', 'the most specific folder wins');
		await expectImage('Areas/Work/Team/Team note.md', 'Assets/areas.png', 'below a non-inheriting folder the inheriting ancestor applies');
		await expectImage('Projects/Project note.md', 'Assets/areas.png', 'a non-inheriting mapping applies to its own folder');
		await expectImage('Projects/Old/Old note.md', null, 'a non-inheriting mapping does not reach subfolders');
		await expectImage('Root note.md', null, 'a note outside every mapped folder has no banner');
		await expectImage('Areas/Wikilink override.md', 'Assets/own.png', 'a quoted wikilink overrides the folder default');
		await expectImage('Areas/Path override.md', 'Assets/own.png', 'a vault path overrides the folder default');
		await expectImage('Areas/Opt out.md', null, 'banner: false shows no banner despite the folder default');
		await expectImage('Areas/Empty value.md', 'Assets/areas.png', 'an empty value falls back to the folder default');
		await expectImage('Areas/Missing image.md', null, 'a missing image shows no banner and no fallback');
		await expectImage('Areas/Remote.md', null, 'a URL is refused');
		await expectImage('Areas/Unquoted.md', null, 'an unquoted wikilink (a YAML list) is refused');
		await expectImage('Areas/Not image.md', null, 'a link to a non-image file is refused');

		r = await step(`return await open('Areas/Broken file.md');`);
		check('an undecodable image file hides the banner', r.count === 1 && r.broken && !r.visible, JSON.stringify(r));

		r = await step(`await open('Areas/Wikilink override.md'); return await open('Areas/Missing image.md');`);
		check('switching to a note whose banner fails leaves no stale banner', r.count === 0, JSON.stringify(r));
		r = await step(`await open('Areas/In area.md'); return await open('Plain.md');`);
		check('switching to a note without a banner removes it', r.count === 0, JSON.stringify(r));

		r = await step(`return await open('Areas/In area.md', 'preview');`);
		check('reading view shows the banner before the inline title', r.mode === 'preview' && r.count === 1 && r.beforeTitle && r.visible, JSON.stringify(r));
		await shot('reading');

		r = await step(`
			const leaf = leafFor('Areas/In area.md');
			const out = [];
			for (const mode of ['source', 'preview', 'source', 'preview', 'source']) {
				await setMode(leaf, mode);
				out.push(info(leaf));
			}
			return out;`);
		check('mode switches keep exactly one banner before the title', r.every((x) => x.count === 1 && x.beforeTitle && x.visible), JSON.stringify(r));

		r = await step(`
			const view = leafFor('Areas/In area.md').view;
			const banner = view.containerEl.querySelector('.interface-toolkit-banner');
			const follows = (a, b) => !!(a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING);
			return { bannerThenTitle: follows(banner, view.inlineTitleEl), titleThenProperties: follows(view.inlineTitleEl, view.metadataEditor.containerEl) };`);
		check('the order is banner, inline title, Properties', r.bannerThenTitle && r.titleThenProperties, JSON.stringify(r));

		r = await step(`
			app.vault.setConfig('showInlineTitle', false);
			await settle();
			const hidden = info(leafFor('Areas/In area.md'));
			app.vault.setConfig('showInlineTitle', true);
			await settle();
			return hidden;`);
		check('with the inline title hidden the banner still shows once', r.count === 1 && r.visible, JSON.stringify(r));

		if (!mobile) {
			r = await step(`
				const split = app.workspace.getLeaf('split');
				await split.openFile(app.vault.getFileByPath('Areas/Work/Work note.md'));
				await settle();
				return { a: info(leafFor('Areas/In area.md')), b: info(split) };`);
			check('two panes show their own banners', r.a.image === 'Assets/areas.png' && r.b.image === 'Assets/work.png' && r.a.count === 1 && r.b.count === 1, JSON.stringify(r));
			await shot('two-panes');
		}

		r = await step(`
			const leaf = app.workspace.getMostRecentLeaf();
			const file = app.vault.getFileByPath('Live edit.md');
			await leaf.openFile(file);
			await settle();
			const without = info(leaf);
			await app.vault.modify(file, '---\\nbanner: "[[own.png]]"\\n---\\n\\n# Live edit\\n');
			await settle(1200);
			const added = info(leaf);
			await app.vault.modify(file, '---\\nbanner: false\\n---\\n\\n# Live edit\\n');
			await settle(1200);
			return { without, added, off: info(leaf) };`);
		check('a banner appears when the property is added to an open note', r.without.count === 0 && r.added.image === 'Assets/own.png', JSON.stringify(r));
		check('the banner goes when the property is set to false', r.off.count === 0, JSON.stringify(r.off));

		r = await step(`
			const plugin = app.plugins.plugins['interface-toolkit'];
			await app.fileManager.renameFile(app.vault.getFileByPath('Assets/areas.png'), 'Assets/areas-renamed.png');
			await settle(1200);
			const mapped = await open('Areas/In area.md');
			await app.fileManager.renameFile(app.vault.getFileByPath('Assets/own.png'), 'Assets/own-renamed.png');
			await settle(1500);
			const linked = await open('Areas/Wikilink override.md');
			return { mapped, linked, images: plugin.settings.banners.folders.map((f) => f.image) };`);
		check('renaming a mapped image updates the mapping and keeps the banner', r.mapped.image === 'Assets/areas-renamed.png' && r.images.includes('Assets/areas-renamed.png'), JSON.stringify(r));
		check('renaming a linked image keeps the note banner (Obsidian updates the link)', r.linked.image === 'Assets/own-renamed.png', JSON.stringify(r.linked));

		r = await step(`
			const plugin = app.plugins.plugins['interface-toolkit'];
			await app.fileManager.renameFile(app.vault.getAbstractFileByPath('Areas/Work'), 'Areas/Job');
			await settle(1200);
			const moved = await open('Areas/Job/Work note.md');
			return { moved, folders: plugin.settings.banners.folders.map((f) => f.folder) };`);
		check('renaming a mapped folder updates the mapping', r.moved.image === 'Assets/work.png' && r.folders.includes('Areas/Job'), JSON.stringify(r));

		r = await step(`
			const leaf = app.workspace.getMostRecentLeaf();
			const shown = await open('Areas/Job/Work note.md');
			await app.vault.delete(app.vault.getFileByPath('Assets/work.png'));
			await settle(800);
			return { shown, after: info(leaf) };`);
		check('deleting the shown image removes the banner', r.shown.count === 1 && r.after.count === 0, JSON.stringify(r));

		r = await step(`
			const leaf = app.workspace.getMostRecentLeaf();
			const waiting = await open('Areas/Missing image.md');
			await app.vault.createBinary('missing.png', await app.vault.adapter.readBinary('Assets/root.png'));
			await settle(800);
			return { waiting, after: info(leaf) };`);
		check('creating a missing image shows the banner', r.waiting.count === 0 && r.after.image === 'missing.png', JSON.stringify(r));

		r = await step(`
			const plugin = app.plugins.plugins['interface-toolkit'];
			const leaf = app.workspace.getMostRecentLeaf();
			const initial = await open('Areas/In area.md');
			plugin.settings.banners.height = 120;
			plugin.settings.banners.fade = false;
			await plugin.saveSettings();
			plugin.applyModules();
			await settle();
			const changed = { ...info(leaf), faded: leaf.view.containerEl.querySelector('.interface-toolkit-banner').classList.contains('is-faded') };
			plugin.settings.banners.height = 240;
			plugin.settings.banners.fade = true;
			await plugin.saveSettings();
			plugin.applyModules();
			return { initial, changed };`);
		check('height and fade changes apply to open banners', r.initial.height === 240 && r.changed.height === 120 && r.changed.faded === false, JSON.stringify(r));

		r = await step(`
			const plugin = () => app.plugins.plugins['interface-toolkit'];
			const listeners = () => [
				...['layout-change', 'file-open'].map((n) => (app.workspace._[n] || []).length),
				...['rename', 'delete', 'modify', 'create'].map((n) => (app.vault._[n] || []).length),
				(app.metadataCache._['changed'] || []).length,
			].join('/');
			const snapshot = () => ({ listeners: listeners(), banners: document.querySelectorAll('.interface-toolkit-banner').length });
			const toggle = async (on) => {
				plugin().settings.banners.enabled = on;
				await plugin().saveSettings();
				plugin().applyModules();
				await settle();
			};
			const start = snapshot();
			await toggle(false);
			const off = snapshot();
			await toggle(true);
			const on = snapshot();
			for (let i = 0; i < 3; i++) {
				await app.plugins.disablePlugin('interface-toolkit');
				await app.plugins.enablePlugin('interface-toolkit');
			}
			await settle();
			const cycled = snapshot();
			await app.plugins.disablePlugin('interface-toolkit');
			await settle();
			const disabled = snapshot();
			await app.plugins.enablePlugin('interface-toolkit');
			await settle();
			return { start, off, on, cycled, disabled };`);
		check('disabling banners removes every banner element', r.start.banners > 0 && r.off.banners === 0, JSON.stringify(r));
		check('disabling banners removes its listeners', r.off.listeners !== r.start.listeners, JSON.stringify(r));
		check('re-enabling restores the same banners and listeners', r.on.banners === r.start.banners && r.on.listeners === r.start.listeners, JSON.stringify(r));
		check('plugin reloads leave no duplicate banners or listeners', r.cycled.banners === r.start.banners && r.cycled.listeners === r.start.listeners, JSON.stringify(r));
		check('disabling the plugin removes all banners', r.disabled.banners === 0, JSON.stringify(r));

		r = await step(`
			const plugin = app.plugins.plugins['interface-toolkit'];
			const t0 = performance.now();
			for (let i = 0; i < 200; i++) plugin.banners.refresh();
			return { tabs: app.workspace.getLeavesOfType('markdown').length, msPerRefresh: Number(((performance.now() - t0) / 200).toFixed(3)) };`);
		console.log(`      refresh cost: ${JSON.stringify(r)}`);

		const errors = app.logs.filter((l) => /error|exception/i.test(l));
		check('no errors in the console', errors.length === 0, errors.slice(0, 5).join(' | '));
	} finally {
		await app.close();
	}

	const after = snapshot();
	const changed = Object.keys(before).filter((p) => before[p] !== after[p]);
	// Live edit.md is edited on purpose; Obsidian rewrites the link in
	// Wikilink override.md when the image it points to is renamed.
	check('no note changed except deliberate edits and Obsidian link updates', changed.every((p) => ['Live edit.md', 'Areas/Wikilink override.md'].includes(p)), changed.join(', '));
	writeFileSync(join(vault, '..', 'settings-after.json'), readFileSync(join(vault, '.obsidian/plugins/interface-toolkit/data.json')));
}
