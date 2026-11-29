/**
 * Normalizes a folder path typed into settings to the form Obsidian uses for
 * `TFolder.path`: forward slashes, no repeated, leading or trailing slashes.
 * The vault root is the empty string, whether written as "" or "/".
 *
 * This is deliberately independent of Obsidian's `normalizePath`, which maps
 * the root to "/" and is unavailable outside the app (in unit tests).
 */
export function normalizeFolderPath(path: string): string {
	return path
		.trim()
		.replace(/\\/g, '/')
		.split('/')
		.filter((segment) => segment !== '' && segment !== '.')
		.join('/');
}

/** Returns the folder part of a vault-relative file path; "" for the root. */
export function parentFolder(filePath: string): string {
	const index = filePath.lastIndexOf('/');
	return index === -1 ? '' : filePath.slice(0, index);
}

/** True when `folder` is `ancestor` itself or lies anywhere beneath it. */
export function isWithinFolder(folder: string, ancestor: string): boolean {
	return ancestor === '' || folder === ancestor || folder.startsWith(`${ancestor}/`);
}

/** Folder depth used for precedence: the root is 0, "a" is 1, "a/b" is 2. */
export function folderDepth(folder: string): number {
	return folder === '' ? 0 : folder.split('/').length;
}

/**
 * Rewrites `path` after `oldPath` was renamed to `newPath`, when `path` is
 * `oldPath` or lies beneath it; returns null when the rename does not affect
 * it.
 */
export function rebasePath(path: string, oldPath: string, newPath: string): string | null {
	if (path === oldPath) return newPath;
	if (oldPath !== '' && path.startsWith(`${oldPath}/`)) return newPath + path.slice(oldPath.length);
	return null;
}
