import { describe, expect, it } from 'vitest';
import {
	findFolderMapping,
	rebaseFolderBanners,
	removeFolderBanner,
	setFolderBanner,
} from '../src/modules/banners/mappings';
import type { FolderBanner } from '../src/settings/settings';
import { rebasePath } from '../src/utils/paths';

const map = (folder: string, image: string, includeSubfolders = true): FolderBanner => ({
	folder,
	image,
	includeSubfolders,
});

describe('findFolderMapping', () => {
	it('finds the first mapping for exactly that folder', () => {
		const folders = [map('Areas/Work', 'w.png'), map('Areas', 'a.png'), map('Areas', 'b.png')];
		expect(findFolderMapping(folders, 'Areas')?.image).toBe('a.png');
	});

	it('does not match ancestors, descendants or prefixes', () => {
		const folders = [map('Areas', 'a.png'), map('Areas/Work', 'w.png')];
		expect(findFolderMapping(folders, 'Areas/Work/Team')).toBeNull();
		expect(findFolderMapping(folders, 'Area')).toBeNull();
	});
});

describe('setFolderBanner', () => {
	it('adds a mapping that includes subfolders', () => {
		const folders: FolderBanner[] = [];
		setFolderBanner(folders, 'Areas', 'Assets/a.png');
		expect(folders).toEqual([map('Areas', 'Assets/a.png', true)]);
	});

	it('changes the image of an existing mapping and keeps its subfolder setting', () => {
		const folders = [map('Areas', 'old.png', false), map('Projects', 'p.png')];
		setFolderBanner(folders, 'Areas', 'new.png');
		expect(folders).toEqual([map('Areas', 'new.png', false), map('Projects', 'p.png')]);
	});

	it('changes only the first of duplicate mappings, the one that applies', () => {
		const folders = [map('Areas', 'a.png'), map('Areas', 'b.png')];
		setFolderBanner(folders, 'Areas', 'c.png');
		expect(folders.map((f) => f.image)).toEqual(['c.png', 'b.png']);
	});
});

describe('removeFolderBanner', () => {
	it('removes every mapping for the folder', () => {
		const folders = [map('Areas', 'a.png'), map('Projects', 'p.png'), map('Areas', 'b.png')];
		expect(removeFolderBanner(folders, 'Areas')).toBe(true);
		expect(folders).toEqual([map('Projects', 'p.png')]);
	});

	it('leaves other folders alone and reports when nothing was removed', () => {
		const folders = [map('Areas/Work', 'w.png')];
		expect(removeFolderBanner(folders, 'Areas')).toBe(false);
		expect(folders).toEqual([map('Areas/Work', 'w.png')]);
	});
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
