import { MarkdownView, type WorkspaceLeaf } from 'obsidian';

// Obsidian has no public API for folding Properties. This file is the only
// place the module touches undocumented app internals or wraps app code; each
// accessor checks the shape it needs and reports "unsupported" instead of
// throwing, so a changed Obsidian release degrades to "Properties are not
// folded". Checked against Obsidian 1.15.1.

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

type SetViewData = (this: MarkdownView, data: string, clear: boolean) => void;

/**
 * Runs `after(view)` each time a Markdown view loads a different note, inside
 * the same synchronous call in which Obsidian applies the note's saved fold
 * state - before anything is drawn. Folding from there shows no expanded
 * frame first, unlike folding from a workspace event, which runs after the
 * note has been drawn.
 *
 * `setViewData(data, clear)` is public `TextFileView` API; `clear` is true
 * when the view is loading a different file. The hook wraps the method on
 * `MarkdownView.prototype`: Obsidian's implementation always runs first and
 * unchanged, and an error in `after` is contained so it cannot break opening a
 * note. The returned function removes the hook. If another plugin wrapped the
 * method after this one, the original cannot be put back without dropping
 * that plugin's wrapper, so this one stays in place as a pass-through.
 *
 * Returns null, installing nothing, when the method is not there to wrap.
 */
export function hookViewDataLoad(after: (view: MarkdownView) => void): (() => void) | null {
	const proto = MarkdownView.prototype as unknown as { setViewData?: unknown };
	const original = proto.setViewData;
	if (typeof original !== 'function') return null;
	let active = true;
	const wrapper = function (this: MarkdownView, data: string, clear: boolean): void {
		(original as SetViewData).call(this, data, clear);
		if (!active || !clear) return;
		try {
			after(this);
		} catch {
			// Folding is cosmetic; never let it interfere with loading a note.
		}
	};
	proto.setViewData = wrapper;
	return () => {
		active = false;
		if (proto.setViewData === wrapper) proto.setViewData = original;
	};
}
