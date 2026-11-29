import { describe, expect, it } from 'vitest';
import { rebaseFolderBanners } from '../src/modules/banners/mappings';
import type { FolderBanner } from '../src/settings/settings';
import { rebasePath } from '../src/utils/paths';

const map = (folder: string, image: string, includeSubfolders = true): FolderBanner => ({
	folder,
	image,
	includeSubfolders,
});

describe('rebaseFolderBanners', () => {
	it('follows a renamed image', () => {
		const folders = [map('Areas', 'Assets/a.png'), map('Projects', 'Assets/b.png')];
		expect(rebaseFolderBanners(folders, 'Assets/a.png', 'Assets/renamed.png', rebasePath)).toBe(true);
		expect(folders.map((f) => f.image)).toEqual(['Assets/renamed.png', 'Assets/b.png']);
	});

	it('follows a renamed folder, for both the mapped folder and images inside it', () => {
		const folders = [map('Areas/Work', 'Areas/Assets/w.png'), map('Projects', 'Assets/p.png')];
		expect(rebaseFolderBanners(folders, 'Areas', 'Domains', rebasePath)).toBe(true);
		expect(folders).toEqual([map('Domains/Work', 'Domains/Assets/w.png'), map('Projects', 'Assets/p.png')]);
	});

	it('leaves the root mapping and link-text images alone', () => {
		const folders = [map('', 'header.png')];
		expect(rebaseFolderBanners(folders, 'Assets/header.png', 'Assets/new.png', rebasePath)).toBe(false);
		expect(folders).toEqual([map('', 'header.png')]);
	});

	it('reports no change for an unrelated rename', () => {
		const folders = [map('Areas', 'Assets/a.png')];
		expect(rebaseFolderBanners(folders, 'Other.md', 'Moved.md', rebasePath)).toBe(false);
	});
});
