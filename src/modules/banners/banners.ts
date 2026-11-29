import { Component, getLinkpath, MarkdownView, Menu, normalizePath, TAbstractFile, TFile, TFolder } from 'obsidian';
import type { ToolkitHost } from '../../types';
import { rebasePath } from '../../utils/paths';
import { BANNER_CLASS, BannerView } from './banner-view';
import { getInlineTitle, getScrollPane } from './internals';
import { ImagePickerModal } from './image-picker';
import { findFolderMapping, rebaseFolderBanners, removeFolderBanner, setFolderBanner } from './mappings';
import { chooseBanner, IMAGE_EXTENSIONS, readOverride, resolveImage } from './resolve';

/**
 * Shows a vault image above the inline title of each open note that has one,
 * chosen from the note's banner property or its folder default.
 *
 * The module never writes to notes. It works only on the open Markdown
 * tabs: each reaction to a workspace, metadata or vault event recomputes the
 * banner of those tabs and adds, updates, moves or removes one element per
 * tab. Nothing is scanned and no image is loaded for notes that are not
 * open.
 */
/** Delay before re-checking tabs whose note was still being laid out. */
const RETRY_MS = 50;
/** Retries before a tab is left alone until the next event; 100 x 50 ms = 5 s. */
const MAX_RETRIES = 100;

export class BannerModule extends Component {
	private readonly banners = new Map<MarkdownView, BannerView>();
	/** Paths of the images currently shown, to tell which vault events matter. */
	private shownImages = new Set<string>();
	private active = false;
	private retryTimer: number | null = null;
	private retries = 0;

	constructor(private readonly host: ToolkitHost) {
		super();
	}

	onload(): void {
		this.active = true;
		const { workspace, metadataCache, vault } = this.host.app;
		workspace.onLayoutReady(() => {
			// The module may have been disabled before the layout finished.
			if (!this.active) return;
			this.registerEvent(workspace.on('layout-change', () => this.refresh()));
			this.registerEvent(
				workspace.on('file-menu', (menu, file) => {
					if (file instanceof TFolder) this.addFolderMenuItems(menu, file);
				}),
			);
			this.registerEvent(workspace.on('file-open', () => this.refresh()));
			this.registerEvent(
				metadataCache.on('changed', (file) => {
					if (this.isOpen(file)) this.refresh();
				}),
			);
			this.registerEvent(vault.on('rename', (file, oldPath) => this.onRename(file, oldPath)));
			this.registerEvent(
				vault.on('delete', (file) => {
					if (this.shownImages.has(file.path)) this.refresh();
				}),
			);
			this.registerEvent(
				vault.on('modify', (file) => {
					// The resource URL changes with the file, so a replaced
					// image is reloaded.
					if (this.shownImages.has(file.path)) this.refresh();
				}),
			);
			this.registerEvent(
				vault.on('create', (file) => {
					// A note may be waiting for exactly this image.
					if (file instanceof TFile && IMAGE_EXTENSIONS.has(file.extension.toLowerCase())) this.refresh();
				}),
			);
			this.refresh();
		});
	}

	onunload(): void {
		this.active = false;
		this.cancelRetry();
		for (const banner of this.banners.values()) banner.remove();
		this.banners.clear();
		this.shownImages.clear();
	}

	/** Recomputes the banner of every open Markdown tab. */
	refresh(): void {
		if (!this.active) return;
		const seen = new Set<MarkdownView>();
		const shown = new Set<string>();
		let incomplete = false;
		for (const leaf of this.host.app.workspace.getLeavesOfType('markdown')) {
			const view = leaf.view;
			// Deferred background tabs are not MarkdownViews until they load.
			if (!(view instanceof MarkdownView)) continue;
			seen.add(view);
			this.removeStrayBanners(view);
			const image = this.imageFor(view);
			if (image === null) {
				this.removeBanner(view);
				continue;
			}
			const anchor = getInlineTitle(view);
			const pane = anchor === null ? null : getScrollPane(anchor);
			if (anchor === null || pane === null) {
				// Between reading view and Live Preview, Obsidian detaches the
				// inline title before attaching it to the other mode, and no
				// event follows. Remove the banner, so no stale image shows, and
				// look again shortly.
				this.removeBanner(view);
				incomplete = true;
				continue;
			}
			let banner = this.banners.get(view);
			if (banner === undefined) {
				banner = new BannerView();
				this.banners.set(view, banner);
			}
			banner.update(this.host.app.vault.getResourcePath(image), this.host.settings.banners);
			banner.place(anchor, pane);
			shown.add(image.path);
		}
		// Views that were closed since the last refresh.
		for (const view of [...this.banners.keys()]) {
			if (!seen.has(view)) this.removeBanner(view);
		}
		this.shownImages = shown;
		this.scheduleRetry(incomplete);
	}

	private scheduleRetry(incomplete: boolean): void {
		if (!incomplete) {
			this.cancelRetry();
			this.retries = 0;
			return;
		}
		if (this.retryTimer !== null || this.retries >= MAX_RETRIES) return;
		this.retries++;
		this.retryTimer = window.setTimeout(() => {
			this.retryTimer = null;
			this.refresh();
		}, RETRY_MS);
	}

	private cancelRetry(): void {
		if (this.retryTimer !== null) {
			window.clearTimeout(this.retryTimer);
			this.retryTimer = null;
		}
	}

	private imageFor(view: MarkdownView): TFile | null {
		const file = view.file;
		if (file === null) return null;
		const { metadataCache } = this.host.app;
		const { frontmatterKey, folders } = this.host.settings.banners;
		const cache = metadataCache.getFileCache(file);
		const value: unknown = cache?.frontmatter?.[frontmatterKey];
		const link = cache?.frontmatterLinks?.find((entry) => entry.key === frontmatterKey)?.link;
		const choice = chooseBanner(file.path, readOverride(value, link), folders);
		if (choice.kind === 'none') return null;
		return resolveImage(choice.reference, file.path, (reference, sourcePath) => this.lookup(reference, sourcePath));
	}

	/** An exact vault path first, then Obsidian's link resolution from the note. */
	private lookup(reference: string, sourcePath: string): TFile | null {
		const { vault, metadataCache } = this.host.app;
		const exact = vault.getAbstractFileByPath(normalizePath(reference));
		if (exact instanceof TFile) return exact;
		return metadataCache.getFirstLinkpathDest(getLinkpath(reference), sourcePath);
	}

	private onRename(file: TAbstractFile, oldPath: string): void {
		const { banners } = this.host.settings;
		if (rebaseFolderBanners(banners.folders, oldPath, file.path, rebasePath)) {
			void this.host.saveSettings();
		}
		this.refresh();
	}

	/**
	 * Adds "Set banner" (or "Change banner") and "Remove banner" to a
	 * folder's context menu. They edit only the folder mappings in the plugin
	 * settings; notes are never touched. A note's own banner is set through its
	 * banner property.
	 */
	private addFolderMenuItems(menu: Menu, folder: TFolder): void {
		const path = folder.isRoot() ? '' : folder.path;
		const mapping = findFolderMapping(this.host.settings.banners.folders, path);
		menu.addItem((item) =>
			item
				.setTitle(mapping === null ? 'Set banner' : 'Change banner')
				.setIcon('image')
				.setSection('action')
				.onClick(() => {
					const name = path === '' ? 'the vault' : folder.name;
					new ImagePickerModal(this.host.app, `Banner image for ${name}`, (image) => {
						setFolderBanner(this.host.settings.banners.folders, path, image.path);
						void this.saveAndRefresh();
					}).open();
				}),
		);
		if (mapping !== null) {
			menu.addItem((item) =>
				item
					.setTitle('Remove banner')
					.setIcon('image-off')
					.setSection('action')
					.onClick(() => {
						if (removeFolderBanner(this.host.settings.banners.folders, path)) void this.saveAndRefresh();
					}),
			);
		}
	}

	private async saveAndRefresh(): Promise<void> {
		await this.host.saveSettings();
		this.refresh();
	}

	private isOpen(file: TFile): boolean {
		for (const view of this.banners.keys()) if (view.file === file) return true;
		return this.host.app.workspace
			.getLeavesOfType('markdown')
			.some((leaf) => leaf.view instanceof MarkdownView && leaf.view.file === file);
	}

	/**
	 * Removes banner elements in the view that this instance does not own,
	 * such as one left behind by a plugin instance that did not unload
	 * cleanly, so a view never shows two banners.
	 */
	private removeStrayBanners(view: MarkdownView): void {
		const own = this.banners.get(view)?.el;
		view.containerEl.querySelectorAll(`.${BANNER_CLASS}`).forEach((el) => {
			if (el !== own) el.remove();
		});
	}

	private removeBanner(view: MarkdownView): void {
		this.banners.get(view)?.remove();
		this.banners.delete(view);
	}
}
