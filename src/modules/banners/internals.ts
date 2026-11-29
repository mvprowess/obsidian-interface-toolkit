import type { MarkdownView } from 'obsidian';

// The banner is placed directly above the note's inline title, which is the
// first element of the note in both reading view and Live Preview. Obsidian
// keeps one inline title element per view as the undocumented `inlineTitleEl`
// field and moves it between the two modes; when the field is missing, the
// element is found by its `.inline-title` class, which themes also target.
// Checked against Obsidian 1.15.1.

/** The view's inline title element, or null when it cannot be found. */
export function getInlineTitle(view: MarkdownView): HTMLElement | null {
	const field: unknown = (view as unknown as { inlineTitleEl?: unknown }).inlineTitleEl;
	if (field instanceof HTMLElement) return field;
	return view.containerEl.querySelector<HTMLElement>('.inline-title');
}

/**
 * The element that scrolls the note around `anchor`: CodeMirror's scroller in
 * Live Preview and source mode, the preview element in reading view. These
 * classes are part of what themes style; null when neither is found.
 */
export function getScrollPane(anchor: HTMLElement): HTMLElement | null {
	return anchor.closest<HTMLElement>('.cm-scroller, .markdown-preview-view');
}
