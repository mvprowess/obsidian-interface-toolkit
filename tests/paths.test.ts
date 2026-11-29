import { describe, expect, it } from 'vitest';
import { folderDepth, isWithinFolder, normalizeFolderPath, parentFolder, rebasePath } from '../src/utils/paths';

describe('normalizeFolderPath', () => {
	it.each([
		['', ''],
		['/', ''],
		['  /  ', ''],
		['.', ''],
		['Areas', 'Areas'],
		['/Areas/', 'Areas'],
		['Areas//Work', 'Areas/Work'],
		['Areas\\Work\\', 'Areas/Work'],
		['./Areas/./Work', 'Areas/Work'],
		['My Folder/Sub folder', 'My Folder/Sub folder'],
	])('%j -> %j', (input, expected) => {
		expect(normalizeFolderPath(input)).toBe(expected);
	});
});

describe('parentFolder', () => {
	it.each([
		['note.md', ''],
		['Areas/note.md', 'Areas'],
		['Areas/Work/note.md', 'Areas/Work'],
	])('%j -> %j', (input, expected) => {
		expect(parentFolder(input)).toBe(expected);
	});
});

describe('isWithinFolder', () => {
	it('treats the root as containing everything', () => {
		expect(isWithinFolder('', '')).toBe(true);
		expect(isWithinFolder('Areas/Work', '')).toBe(true);
	});

	it('matches the folder itself and its descendants', () => {
		expect(isWithinFolder('Areas', 'Areas')).toBe(true);
		expect(isWithinFolder('Areas/Work', 'Areas')).toBe(true);
	});

	it('does not match a sibling that shares a prefix', () => {
		expect(isWithinFolder('Areas2', 'Areas')).toBe(false);
		expect(isWithinFolder('Area', 'Areas')).toBe(false);
		expect(isWithinFolder('', 'Areas')).toBe(false);
	});
});

describe('folderDepth', () => {
	it.each([
		['', 0],
		['Areas', 1],
		['Areas/Work/Team', 3],
	])('%j -> %d', (input, expected) => {
		expect(folderDepth(input)).toBe(expected);
	});
});

describe('rebasePath', () => {
	it('rewrites the renamed path itself', () => {
		expect(rebasePath('img/a.png', 'img/a.png', 'img/b.png')).toBe('img/b.png');
	});

	it('rewrites paths beneath a renamed folder', () => {
		expect(rebasePath('Areas/Work', 'Areas', 'Domains')).toBe('Domains/Work');
		expect(rebasePath('Areas/Work/x.png', 'Areas/Work', 'Work')).toBe('Work/x.png');
	});

	it('leaves unrelated and prefix-sharing paths alone', () => {
		expect(rebasePath('Areas2/x.png', 'Areas', 'Domains')).toBeNull();
		expect(rebasePath('img/a.png', 'img/b.png', 'img/c.png')).toBeNull();
		expect(rebasePath('anything', '', 'x')).toBeNull();
	});
});
