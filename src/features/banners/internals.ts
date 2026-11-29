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
