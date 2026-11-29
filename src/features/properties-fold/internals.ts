import type { MarkdownView, WorkspaceLeaf } from 'obsidian';

// Obsidian has no public API for folding Properties. This module is the only
// place the feature touches undocumented app internals; each accessor checks
// the shape it needs and reports "unsupported" instead of throwing, so a
// changed Obsidian release degrades to "Properties are not folded". Checked
// against Obsidian 1.15.1.

/**
 * The in-document Properties editor, held by `MarkdownView` as the
 * undocumented `metadataEditor` field - the object the core "Toggle fold
 * properties" command and the Properties header use.
 *
 * - `collapsed` is the current fold state.
 * - `setCollapse(collapsed, animate)` folds or unfolds. With `animate` false
 *   it changes only the presentation; Obsidian does not record it in its
 *   per-note fold state, so nothing is persisted on the plugin's behalf.
 */
interface MetadataEditorLike {
	collapsed: boolean;
	setCollapse(collapsed: boolean, animate?: boolean): void;
}

function isMetadataEditorLike(value: unknown): value is MetadataEditorLike {
	if (typeof value !== 'object' || value === null) return false;
	const candidate = value as Partial<MetadataEditorLike>;
	return typeof candidate.collapsed === 'boolean' && typeof candidate.setCollapse === 'function';
}

/**
 * Folds the Properties of `view` without animation. Returns false, and does
 * nothing, when this Obsidian version does not expose the editor as described
 * above.
 */
export function collapseProperties(view: MarkdownView): boolean {
	const editor: unknown = (view as unknown as { metadataEditor?: unknown }).metadataEditor;
	if (!isMetadataEditorLike(editor)) return false;
	if (!editor.collapsed) editor.setCollapse(true, false);
	return true;
}

/**
 * True while the leaf is still opening a view or file. `WorkspaceLeaf` sets
 * the undocumented `working` flag for the whole of `setViewState`, and a
 * Markdown view restores the note's saved fold state at the end of it, which
 * would undo a fold applied earlier. Unknown shapes count as "not loading".
 */
export function isLeafLoading(leaf: WorkspaceLeaf): boolean {
	return (leaf as unknown as { working?: unknown }).working === true;
}
