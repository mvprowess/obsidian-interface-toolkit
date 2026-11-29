import { normalizeFolderPath } from '../utils/paths';

/** One folder-to-image mapping. Paths are vault-relative, without slashes at either end. */
export interface FolderBanner {
	/** Folder path; an empty string is the vault root. */
	folder: string;
	/** Vault path or link text of the image. */
	image: string;
	/** Whether notes in nested folders inherit this image. */
	includeSubfolders: boolean;
}

export interface PropertiesFoldSettings {
	enabled: boolean;
	/** Leaves a note created in this session expanded the first time it opens. */
	keepNewNotesExpanded: boolean;
}

export interface BannerSettings {
	enabled: boolean;
	/** Frontmatter key whose value overrides the folder default. */
	frontmatterKey: string;
	folders: FolderBanner[];
	/** Banner height in pixels. */
	height: number;
	/** Vertical focus of the image, 0 (top) to 100 (bottom). */
	position: number;
	/** Fades the banner's lower edge into the note background. */
	fade: boolean;
	/** Spans the whole note pane instead of the readable line width. */
	fullWidth: boolean;
}

export interface InterfaceToolkitSettings {
	propertiesFold: PropertiesFoldSettings;
	banners: BannerSettings;
}

export const BANNER_HEIGHT_MIN = 60;
export const BANNER_HEIGHT_MAX = 800;

export const DEFAULT_SETTINGS: InterfaceToolkitSettings = {
	propertiesFold: {
		enabled: true,
		keepNewNotesExpanded: true,
	},
	banners: {
		enabled: true,
		frontmatterKey: 'banner',
		folders: [],
		height: 240,
		position: 50,
		fade: true,
		fullWidth: false,
	},
};

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readBoolean(value: unknown, fallback: boolean): boolean {
	return typeof value === 'boolean' ? value : fallback;
}

function readNumber(value: unknown, fallback: number, min: number, max: number): number {
	if (typeof value !== 'number' || !Number.isFinite(value)) return fallback;
	return Math.min(max, Math.max(min, Math.round(value)));
}

function readFolderBanner(value: unknown): FolderBanner | null {
	// An entry without a folder string is dropped rather than read as the
	// vault root, which would apply its image to every note.
	if (!isRecord(value) || typeof value.folder !== 'string') return null;
	return {
		folder: normalizeFolderPath(value.folder),
		image: typeof value.image === 'string' ? value.image.trim() : '',
		includeSubfolders: readBoolean(value.includeSubfolders, true),
	};
}

/**
 * Builds complete settings from whatever `loadData()` returned: missing or
 * mistyped fields take their defaults, unknown fields are dropped, numbers
 * are clamped to their ranges and unreadable folder entries are dropped. Incomplete folder entries (no
 * image yet) are kept so that a row being filled in survives a reload; the
 * banner resolver ignores them.
 */
export function normalizeSettings(raw: unknown): InterfaceToolkitSettings {
	const data = isRecord(raw) ? raw : {};
	const fold = isRecord(data.propertiesFold) ? data.propertiesFold : {};
	const banners = isRecord(data.banners) ? data.banners : {};
	const defaults = DEFAULT_SETTINGS;

	const key = typeof banners.frontmatterKey === 'string' ? banners.frontmatterKey.trim() : '';
	const folders = Array.isArray(banners.folders)
		? banners.folders.map(readFolderBanner).filter((entry): entry is FolderBanner => entry !== null)
		: [];

	return {
		propertiesFold: {
			enabled: readBoolean(fold.enabled, defaults.propertiesFold.enabled),
			keepNewNotesExpanded: readBoolean(fold.keepNewNotesExpanded, defaults.propertiesFold.keepNewNotesExpanded),
		},
		banners: {
			enabled: readBoolean(banners.enabled, defaults.banners.enabled),
			frontmatterKey: key === '' ? defaults.banners.frontmatterKey : key,
			folders,
			height: readNumber(banners.height, defaults.banners.height, BANNER_HEIGHT_MIN, BANNER_HEIGHT_MAX),
			position: readNumber(banners.position, defaults.banners.position, 0, 100),
			fade: readBoolean(banners.fade, defaults.banners.fade),
			fullWidth: readBoolean(banners.fullWidth, defaults.banners.fullWidth),
		},
	};
}
