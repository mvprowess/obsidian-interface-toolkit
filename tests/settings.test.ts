import { describe, expect, it } from 'vitest';
import { BANNER_HEIGHT_MAX, BANNER_HEIGHT_MIN, DEFAULT_SETTINGS, normalizeSettings } from '../src/settings/settings';

describe('normalizeSettings', () => {
	it.each([undefined, null, 'text', 42, []])('returns the defaults for %j', (raw) => {
		expect(normalizeSettings(raw)).toEqual(DEFAULT_SETTINGS);
	});

	it('does not share the default folder list between results', () => {
		const a = normalizeSettings(undefined);
		a.banners.folders.push({ folder: 'x', image: 'y.png', includeSubfolders: true });
		expect(normalizeSettings(undefined).banners.folders).toEqual([]);
		expect(DEFAULT_SETTINGS.banners.folders).toEqual([]);
	});

	it('keeps valid values', () => {
		const raw = {
			propertiesFold: { enabled: false, keepNewNotesExpanded: false },
			banners: {
				enabled: false,
				frontmatterKey: 'cover',
				folders: [{ folder: 'Areas', image: 'img/a.png', includeSubfolders: false }],
				height: 300,
				position: 20,
				fade: false,
				fullWidth: true,
			},
		};
		expect(normalizeSettings(raw)).toEqual(raw);
	});

	it('replaces mistyped fields with their defaults', () => {
		const result = normalizeSettings({
			propertiesFold: { enabled: 'yes', keepNewNotesExpanded: 1 },
			banners: { enabled: null, frontmatterKey: 7, folders: 'Areas', height: '300', position: NaN, fade: 'no', fullWidth: 1 },
		});
		expect(result).toEqual(DEFAULT_SETTINGS);
	});

	it('falls back to the default key when the key is blank', () => {
		expect(normalizeSettings({ banners: { frontmatterKey: '   ' } }).banners.frontmatterKey).toBe('banner');
		expect(normalizeSettings({ banners: { frontmatterKey: ' cover ' } }).banners.frontmatterKey).toBe('cover');
	});

	it('clamps and rounds numbers', () => {
		const low = normalizeSettings({ banners: { height: 1, position: -5 } }).banners;
		const high = normalizeSettings({ banners: { height: 10_000, position: 500 } }).banners;
		expect([low.height, low.position]).toEqual([BANNER_HEIGHT_MIN, 0]);
		expect([high.height, high.position]).toEqual([BANNER_HEIGHT_MAX, 100]);
		expect(normalizeSettings({ banners: { height: 250.6 } }).banners.height).toBe(251);
		expect(normalizeSettings({ banners: { height: Infinity } }).banners.height).toBe(DEFAULT_SETTINGS.banners.height);
	});

	it('normalizes folder entries and drops unreadable ones', () => {
		const result = normalizeSettings({
			banners: {
				folders: [
					{ folder: '/Areas//Work/', image: '  img/w.png ', includeSubfolders: false },
					{ folder: '\\Projects\\', image: 'p.png' },
					{ image: 'no folder.png' },
					{ folder: '/', image: 'root.png' },
					'not an entry',
					null,
					['Areas', 'a.png'],
				],
			},
		});
		expect(result.banners.folders).toEqual([
			{ folder: 'Areas/Work', image: 'img/w.png', includeSubfolders: false },
			{ folder: 'Projects', image: 'p.png', includeSubfolders: true },
			{ folder: '', image: 'root.png', includeSubfolders: true },
		]);
	});

	it('drops unknown fields', () => {
		const result = normalizeSettings({ extra: true, propertiesFold: { enabled: false, other: 1 } });
		expect(result).toEqual({ ...DEFAULT_SETTINGS, propertiesFold: { enabled: false, keepNewNotesExpanded: true } });
	});

	it('keeps an entry whose image is still empty', () => {
		const result = normalizeSettings({ banners: { folders: [{ folder: 'Areas', image: '' }] } });
		expect(result.banners.folders).toEqual([{ folder: 'Areas', image: '', includeSubfolders: true }]);
	});
});
