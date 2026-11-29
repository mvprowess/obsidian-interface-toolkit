export interface PropertiesFoldSettings {
	enabled: boolean;
	/** Leaves a note created in this session expanded the first time it opens. */
	keepNewNotesExpanded: boolean;
}

export interface InterfaceToolkitSettings {
	propertiesFold: PropertiesFoldSettings;
}

export const DEFAULT_SETTINGS: InterfaceToolkitSettings = {
	propertiesFold: {
		enabled: true,
		keepNewNotesExpanded: true,
	},
};

type UnknownRecord = Record<string, unknown>;

function isRecord(value: unknown): value is UnknownRecord {
	return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readBoolean(value: unknown, fallback: boolean): boolean {
	return typeof value === 'boolean' ? value : fallback;
}

/**
 * Builds complete settings from whatever `loadData()` returned: missing or
 * mistyped fields take their defaults.
 */
export function normalizeSettings(raw: unknown): InterfaceToolkitSettings {
	const data = isRecord(raw) ? raw : {};
	const fold = isRecord(data.propertiesFold) ? data.propertiesFold : {};
	const defaults = DEFAULT_SETTINGS;

	return {
		propertiesFold: {
			enabled: readBoolean(fold.enabled, defaults.propertiesFold.enabled),
			keepNewNotesExpanded: readBoolean(fold.keepNewNotesExpanded, defaults.propertiesFold.keepNewNotesExpanded),
		},
	};
}
