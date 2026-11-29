import { Component, MarkdownView, TFile } from 'obsidian';
import type { ToolkitHost } from '../../types';
import { collapseProperties, isLeafLoading } from './internals';

/** Delay before re-checking tabs that were still opening during a sweep. */
const RETRY_MS = 50;
/** Retries per opening tab before it is left alone; 100 x 50 ms = 5 s. */
const MAX_RETRIES = 100;

/**
 * Folds the in-document Properties once each time a note is opened in a
 * Markdown tab, then leaves the tab alone.
 *
 * A tab is handled again only when it shows a different file object than the
 * one it was last handled for, so a manual expansion stays open while the
 * note is read or edited, across focus changes, typing, layout changes and
 * switches between reading view and Live Preview. Renaming the open note
 * keeps the same `TFile`, so it does not refold either. Opening another note
 * in the tab and coming back counts as a new open and folds again.
 *
 * The feature reacts to workspace events, walking the open Markdown tabs; it
 * does not observe the DOM. The only timer is a short retry while a tab is
 * still opening its note, which stops once the tab has loaded.
 */
export class PropertiesFoldFeature extends Component {
	/** The file each view was last handled for. */
	private readonly handled = new WeakMap<MarkdownView, TFile>();
	/** Notes created while the feature is active and not yet opened. */
	private readonly created = new WeakSet<TFile>();
	private active = false;
	private retryTimer: number | null = null;
	private retries = 0;

	constructor(private readonly host: ToolkitHost) {
		super();
	}

	onload(): void {
		this.active = true;
		const { workspace, vault } = this.host.app;
		workspace.onLayoutReady(() => {
			// The feature may have been disabled before the layout finished.
			if (!this.active) return;
			// Registered only after layout-ready: during startup Obsidian
			// reports every existing file as created.
			this.registerEvent(
				vault.on('create', (file) => {
					if (file instanceof TFile && file.extension === 'md') this.created.add(file);
				}),
			);
			this.registerEvent(workspace.on('file-open', () => this.sweep()));
			this.registerEvent(workspace.on('layout-change', () => this.sweep()));
			this.sweep();
		});
	}

	onunload(): void {
		this.active = false;
		this.cancelRetry();
	}

	/** Handles every open Markdown tab whose file has changed since it was last seen. */
	private sweep(): void {
		if (!this.active) return;
		const { keepNewNotesExpanded } = this.host.settings.propertiesFold;
		let loading = false;
		for (const leaf of this.host.app.workspace.getLeavesOfType('markdown')) {
			const view = leaf.view;
			// Background tabs Obsidian has not loaded yet are not MarkdownViews;
			// they are handled when they load and the workspace reports it.
			if (!(view instanceof MarkdownView) || view.file === null) continue;
			const file = view.file;
			if (this.handled.get(view) === file) continue;
			// Folding now would be undone when the tab finishes opening.
			if (isLeafLoading(leaf)) {
				loading = true;
				continue;
			}
			this.handled.set(view, file);
			if (this.created.has(file)) {
				this.created.delete(file);
				if (keepNewNotesExpanded) continue;
			}
			collapseProperties(view);
		}
		this.scheduleRetry(loading);
	}

	private scheduleRetry(loading: boolean): void {
		if (!loading) {
			this.cancelRetry();
			this.retries = 0;
			return;
		}
		if (this.retryTimer !== null || this.retries >= MAX_RETRIES) return;
		this.retries++;
		this.retryTimer = window.setTimeout(() => {
			this.retryTimer = null;
			this.sweep();
		}, RETRY_MS);
	}

	private cancelRetry(): void {
		if (this.retryTimer !== null) {
			window.clearTimeout(this.retryTimer);
			this.retryTimer = null;
		}
	}
}
