import type { FolderBanner } from '../../settings/settings';
import { folderDepth, isWithinFolder, parentFolder } from '../../utils/paths';

// Banner selection, kept free of runtime Obsidian imports so it can be unit
// tested. The feature supplies what Obsidian knows - the frontmatter value,
// the link Obsidian parsed from it, and file lookups - as plain values and
// functions.

/** What a note's own frontmatter says about its banner. */
export type Override =
	/** No usable value: the folder default applies. */
	| { kind: 'absent' }
	/** `false`: the note opts out, including out of its folder default. */
	| { kind: 'off' }
	/** A link or path naming the image. */
	| { kind: 'reference'; reference: string }
	/** A value that cannot name a vault image; the note shows no banner. */
	| { kind: 'invalid'; reason: string };

/** The banner chosen for a note, before the image is looked up. */
export type BannerChoice =
	| { kind: 'none' }
	| { kind: 'note'; reference: string }
	| { kind: 'folder'; reference: string; folder: string };

/** Extensions Obsidian displays as images. */
export const IMAGE_EXTENSIONS: ReadonlySet<string> = new Set([
	'avif',
	'bmp',
	'gif',
	'jpeg',
	'jpg',
	'png',
	'svg',
	'webp',
]);

// Anything with a URI scheme ("https:", "data:", "file:", "app:") is refused
// rather than looked up: banners come from vault files only. A single letter
// before the colon is a Windows drive, which is not a vault path either.
const URI_SCHEME = /^[a-z][a-z0-9+.-]*:/i;

/**
 * Reads the frontmatter value of the banner key.
 *
 * `linkTarget` is the link text Obsidian parsed from that property, when it
 * holds a wikilink or Markdown link (`[[header.png]]`); it takes precedence,
 * so link syntax is interpreted by Obsidian and not here. Otherwise a string
 * value is used as a vault path or link path.
 *
 * - missing, `null`, or an empty or blank string: `absent`
 * - `false`: `off`
 * - a parsed link, or a non-empty string without a URI scheme: `reference`
 * - anything else (numbers, `true`, lists, objects, URLs): `invalid`
 */
export function readOverride(value: unknown, linkTarget: string | undefined): Override {
	if (value === undefined || value === null) return { kind: 'absent' };
	if (value === false) return { kind: 'off' };
	if (linkTarget !== undefined && linkTarget.trim() !== '') {
		const target = linkTarget.trim();
		if (URI_SCHEME.test(target)) return { kind: 'invalid', reason: 'not a vault file' };
		return { kind: 'reference', reference: target };
	}
	if (typeof value !== 'string') return { kind: 'invalid', reason: 'not a link or path' };
	const text = value.trim();
	if (text === '') return { kind: 'absent' };
	if (URI_SCHEME.test(text)) return { kind: 'invalid', reason: 'not a vault file' };
	// Link syntax Obsidian did not parse as a link (for example a wikilink
	// written without quotes, which YAML reads as a nested list, or a
	// malformed one) is refused instead of being guessed at.
	if (text.includes('[[') || text.includes('](')) return { kind: 'invalid', reason: 'unrecognized link' };
	return { kind: 'reference', reference: text };
}

/**
 * Finds the folder mapping that applies to a note: among the mappings for
 * the note's folder, and those of its ancestors that include subfolders, the
 * deepest folder wins. Among mappings for the same folder, the first one in
 * the list wins. Mappings without an image are ignored.
 */
export function findFolderBanner(notePath: string, folders: readonly FolderBanner[]): FolderBanner | null {
	const noteFolder = parentFolder(notePath);
	let best: FolderBanner | null = null;
	let bestDepth = -1;
	for (const mapping of folders) {
		if (mapping.image === '') continue;
		const applies =
			mapping.folder === noteFolder || (mapping.includeSubfolders && isWithinFolder(noteFolder, mapping.folder));
		if (!applies) continue;
		const depth = folderDepth(mapping.folder);
		if (depth > bestDepth) {
			best = mapping;
			bestDepth = depth;
		}
	}
	return best;
}

/**
 * Chooses a note's banner. The note's own value overrides its folder
 * default; an invalid value shows no banner rather than falling back, so a
 * broken reference is visible instead of silently replaced.
 */
export function chooseBanner(notePath: string, override: Override, folders: readonly FolderBanner[]): BannerChoice {
	switch (override.kind) {
		case 'off':
		case 'invalid':
			return { kind: 'none' };
		case 'reference':
			return { kind: 'note', reference: override.reference };
		case 'absent': {
			const mapping = findFolderBanner(notePath, folders);
			return mapping === null
				? { kind: 'none' }
				: { kind: 'folder', reference: mapping.image, folder: mapping.folder };
		}
	}
}

/** The minimum a vault file needs to be shown as a banner. */
export interface ImageFileLike {
	path: string;
	extension: string;
}

/**
 * Looks a reference up and accepts it only when it is an image file. The
 * lookup is Obsidian's: an exact vault path first, then link resolution
 * relative to `sourcePath`. Returns null for a missing file or a file that
 * is not an image.
 */
export function resolveImage<F extends ImageFileLike>(
	reference: string,
	sourcePath: string,
	lookup: (reference: string, sourcePath: string) => F | null,
): F | null {
	const file = lookup(reference, sourcePath);
	if (file === null) return null;
	return IMAGE_EXTENSIONS.has(file.extension.toLowerCase()) ? file : null;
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
