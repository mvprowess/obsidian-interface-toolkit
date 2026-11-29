import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, normalizeSettings } from '../src/settings/settings';

describe('normalizeSettings', () => {
	it.each([undefined, null, 'text', 42, []])('returns the defaults for %j', (raw) => {
		expect(normalizeSettings(raw)).toEqual(DEFAULT_SETTINGS);
	});

	it('keeps valid values', () => {
		const raw = {
			propertiesFold: { enabled: false, keepNewNotesExpanded: false },
		};
		expect(normalizeSettings(raw)).toEqual(raw);
	});

	it('replaces mistyped fields with their defaults', () => {
		const result = normalizeSettings({
			propertiesFold: { enabled: 'yes', keepNewNotesExpanded: 1 },
		});
		expect(result).toEqual(DEFAULT_SETTINGS);
	});

	it('drops unknown fields', () => {
		expect(normalizeSettings({ extra: true, propertiesFold: { enabled: false, other: 1 } })).toEqual({
			propertiesFold: { enabled: false, keepNewNotesExpanded: true },
		});
	});
});
