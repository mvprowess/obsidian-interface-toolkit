import { App, getLinkpath, normalizePath, Setting, TFile, TFolder } from 'obsidian';
import { IMAGE_EXTENSIONS } from '../modules/banners/resolve';
import { normalizeFolderPath } from '../utils/paths';
import { BANNER_HEIGHT_MAX, BANNER_HEIGHT_MIN, DEFAULT_SETTINGS, type BannerSettings, type FolderBanner } from './settings';
import { FolderSuggest, ImageSuggest } from './suggest';

export interface BannerSettingsContext {
	app: App;
	settings: BannerSettings;
	/** Saves and applies the settings. */
	commit(): Promise<void>;
	/** Re-renders the whole settings tab. */
	redisplay(): void;
}

/** Renders the Banners section of the settings tab. */
export function displayBannerSettings(containerEl: HTMLElement, ctx: BannerSettingsContext): void {
	const { settings } = ctx;
	new Setting(containerEl).setName('Banners').setHeading();

	new Setting(containerEl)
		.setName('Show banners')
		.setDesc('Shows a local image above the title of notes that have a banner property or a folder default.')
		.addToggle((toggle) =>
			toggle.setValue(settings.enabled).onChange(async (value) => {
				settings.enabled = value;
				await ctx.commit();
			}),
		);

	new Setting(containerEl)
		.setName('Banner property')
		.setDesc(
			'The property that sets a note\'s own banner, as a link or a vault path. Set it to false to show no banner on that note.',
		)
		.addText((text) =>
			text
				.setPlaceholder(DEFAULT_SETTINGS.banners.frontmatterKey)
				.setValue(settings.frontmatterKey)
				.onChange(async (value) => {
					settings.frontmatterKey = value.trim() === '' ? DEFAULT_SETTINGS.banners.frontmatterKey : value.trim();
					await ctx.commit();
				}),
		);

	new Setting(containerEl)
		.setName('Height')
		.setDesc('Banner height in pixels.')
		.addSlider((slider) =>
			slider
				.setLimits(BANNER_HEIGHT_MIN, BANNER_HEIGHT_MAX, 10)
				.setValue(settings.height)
				.onChange(async (value) => {
					settings.height = value;
					await ctx.commit();
				}),
		);

	new Setting(containerEl)
		.setName('Vertical position')
		.setDesc('Which part of the image stays visible when it is cropped, from 0 (top) to 100 (bottom).')
		.addSlider((slider) =>
			slider
				.setLimits(0, 100, 5)
				.setValue(settings.position)
				.onChange(async (value) => {
					settings.position = value;
					await ctx.commit();
				}),
		);

	new Setting(containerEl)
		.setName('Full width')
		.setDesc('Spans the whole width of the note pane instead of the readable line width.')
		.addToggle((toggle) =>
			toggle.setValue(settings.fullWidth).onChange(async (value) => {
				settings.fullWidth = value;
				await ctx.commit();
			}),
		);

	new Setting(containerEl)
		.setName('Fade lower edge')
		.setDesc('Blends the bottom of the banner into the note.')
		.addToggle((toggle) =>
			toggle.setValue(settings.fade).onChange(async (value) => {
				settings.fade = value;
				await ctx.commit();
			}),
		);

	new Setting(containerEl).setName('Folder banners').setHeading();
	new Setting(containerEl).setDesc(
		'Notes in a folder show its image unless they set their own. The most specific folder wins. Use / for the whole vault.',
	);

	settings.folders.forEach((mapping, index) => displayFolderBanner(containerEl, ctx, mapping, index));

	new Setting(containerEl).addButton((button) =>
		button.setButtonText('Add folder banner').onClick(async () => {
			settings.folders.push({ folder: '', image: '', includeSubfolders: true });
			await ctx.commit();
			ctx.redisplay();
		}),
	);
}

function displayFolderBanner(containerEl: HTMLElement, ctx: BannerSettingsContext, mapping: FolderBanner, index: number) {
	const setting = new Setting(containerEl);
	const describe = () => setting.setDesc(describeMapping(ctx.app, mapping));
	describe();

	setting.addText((text) => {
		text.setPlaceholder('Folder').setValue(mapping.folder === '' ? '/' : mapping.folder);
		const apply = async (value: string) => {
			mapping.folder = normalizeFolderPath(value);
			describe();
			await ctx.commit();
		};
		text.onChange(apply);
		new FolderSuggest(ctx.app, text.inputEl, (value) => void apply(value));
	});

	setting.addText((text) => {
		text.setPlaceholder('Image').setValue(mapping.image);
		const apply = async (value: string) => {
			mapping.image = value.trim();
			describe();
			await ctx.commit();
		};
		text.onChange(apply);
		new ImageSuggest(ctx.app, text.inputEl, (value) => void apply(value));
	});

	setting.addToggle((toggle) =>
		toggle
			.setTooltip('Include subfolders')
			.setValue(mapping.includeSubfolders)
			.onChange(async (value) => {
				mapping.includeSubfolders = value;
				describe();
				await ctx.commit();
			}),
	);

	setting.addExtraButton((button) =>
		button
			.setIcon('trash')
			.setTooltip('Remove')
			.onClick(async () => {
				ctx.settings.folders.splice(index, 1);
				await ctx.commit();
				ctx.redisplay();
			}),
	);
}

/** One line describing a mapping and whether its folder and image exist. */
function describeMapping(app: App, mapping: FolderBanner): string {
	let where: string;
	if (mapping.folder === '') where = mapping.includeSubfolders ? 'The whole vault' : 'Notes at the top of the vault';
	else where = mapping.includeSubfolders ? `${mapping.folder} and its subfolders` : `${mapping.folder} only`;
	const problems: string[] = [];
	if (mapping.folder !== '' && !(app.vault.getAbstractFileByPath(mapping.folder) instanceof TFolder)) {
		problems.push('folder not found');
	}
	if (mapping.image === '') {
		problems.push('no image set');
	} else if (!isImage(app, mapping.image)) {
		problems.push('image not found');
	}
	return problems.length === 0 ? where : `${where} - ${problems.join(', ')}`;
}

function isImage(app: App, reference: string): boolean {
	const exact = app.vault.getAbstractFileByPath(normalizePath(reference));
	const file = exact instanceof TFile ? exact : app.metadataCache.getFirstLinkpathDest(getLinkpath(reference), '');
	return file !== null && IMAGE_EXTENSIONS.has(file.extension.toLowerCase());
}
