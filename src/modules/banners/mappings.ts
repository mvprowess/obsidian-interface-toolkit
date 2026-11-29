import type { FolderBanner } from '../../settings/settings';

// Edits to the folder-to-image mappings in the plugin settings. Pure, so the
// rules are unit-tested; the module saves the settings afterwards.

/**
 * Updates folder mappings after a vault rename, so a renamed image or folder
 * keeps its mapping. Only exact vault paths are rewritten; a mapping that
 * names its image by link text is left as written. Returns whether anything
 * changed.
 */
export function rebaseFolderBanners(
	folders: FolderBanner[],
	oldPath: string,
	newPath: string,
	rebase: (path: string, oldPath: string, newPath: string) => string | null,
): boolean {
	let changed = false;
	for (const mapping of folders) {
		const folder = mapping.folder === '' ? null : rebase(mapping.folder, oldPath, newPath);
		if (folder !== null && folder !== mapping.folder) {
			mapping.folder = folder;
			changed = true;
		}
		const image = mapping.image === '' ? null : rebase(mapping.image, oldPath, newPath);
		if (image !== null && image !== mapping.image) {
			mapping.image = image;
			changed = true;
		}
	}
	return changed;
}
