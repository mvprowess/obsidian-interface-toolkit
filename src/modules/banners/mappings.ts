import type { FolderBanner } from '../../settings/settings';

// Edits to the folder-to-image mappings in the plugin settings. Pure, so the
// rules are unit-tested; the module saves the settings afterwards.

/** The mapping for exactly `folder`, or null. With duplicates, the first one - the one that applies. */
export function findFolderMapping(folders: readonly FolderBanner[], folder: string): FolderBanner | null {
	return folders.find((mapping) => mapping.folder === folder) ?? null;
}

/**
 * Sets the banner image of `folder`. An existing mapping for the folder keeps
 * its subfolder setting and gets the new image; otherwise a mapping that
 * includes subfolders is added.
 */
export function setFolderBanner(folders: FolderBanner[], folder: string, image: string): void {
	const existing = findFolderMapping(folders, folder);
	if (existing === null) {
		folders.push({ folder, image, includeSubfolders: true });
	} else {
		existing.image = image;
	}
}

/** Removes every mapping for exactly `folder`; returns whether one existed. */
export function removeFolderBanner(folders: FolderBanner[], folder: string): boolean {
	const before = folders.length;
	for (let i = folders.length - 1; i >= 0; i--) {
		if (folders[i]?.folder === folder) folders.splice(i, 1);
	}
	return folders.length !== before;
}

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
