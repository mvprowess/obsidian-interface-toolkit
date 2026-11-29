import { describe, expect, it } from 'vitest';
import {
	chooseBanner,
	findFolderBanner,
	type ImageFileLike,
	readOverride,
	rebaseFolderBanners,
	resolveImage,
} from '../src/features/banners/resolve';
import type { FolderBanner } from '../src/settings/settings';
import { rebasePath } from '../src/utils/paths';

const map = (folder: string, image: string, includeSubfolders = true): FolderBanner => ({
	folder,
	image,
	includeSubfolders,
});

describe('readOverride', () => {
	it.each([undefined, null, '', '   '])('treats %j as absent', (value) => {
		expect(readOverride(value, undefined)).toEqual({ kind: 'absent' });
	});

	it('treats false as an explicit opt-out', () => {
		expect(readOverride(false, undefined)).toEqual({ kind: 'off' });
	});

	it('prefers the link Obsidian parsed from the value', () => {
		expect(readOverride('[[Assets/header.png|Header]]', 'Assets/header.png')).toEqual({
			kind: 'reference',
			reference: 'Assets/header.png',
		});
	});

	it('uses a plain string as a path or link path', () => {
		expect(readOverride(' Assets/header.png ', undefined)).toEqual({
			kind: 'reference',
			reference: 'Assets/header.png',
		});
		expect(readOverride('header.png', undefined)).toEqual({ kind: 'reference', reference: 'header.png' });
	});

	it.each(['https://example.com/a.png', 'data:image/png;base64,AAAA', 'file:///etc/passwd', 'app://local/a.png', 'C:\\img.png'])(
		'refuses the non-vault reference %j',
		(value) => {
			expect(readOverride(value, undefined).kind).toBe('invalid');
		},
	);

	it('refuses a URL even when Obsidian parsed it as a link', () => {
		expect(readOverride('[x](https://example.com/a.png)', 'https://example.com/a.png').kind).toBe('invalid');
	});

	it.each([['[[header.png]]'], ['![](header.png)'], ['[[broken']])('refuses unparsed link syntax %j', (value) => {
		expect(readOverride(value, undefined).kind).toBe('invalid');
	});

	it.each([true, 42, [['header.png']], ['header.png'], { path: 'header.png' }])('refuses the non-string %j', (value) => {
		expect(readOverride(value, undefined).kind).toBe('invalid');
	});
});

describe('findFolderBanner', () => {
	const folders = [
		map('', 'root.png'),
		map('Areas', 'areas.png'),
		map('Areas/Work', 'work.png', false),
		map('Projects', 'projects.png', false),
	];

	it('applies the root mapping to notes anywhere', () => {
		expect(findFolderBanner('note.md', folders)?.image).toBe('root.png');
		expect(findFolderBanner('Other/Deep/note.md', folders)?.image).toBe('root.png');
	});

	it('lets the most specific folder win', () => {
		expect(findFolderBanner('Areas/note.md', folders)?.image).toBe('areas.png');
		expect(findFolderBanner('Areas/Work/note.md', folders)?.image).toBe('work.png');
	});

	it('falls back to an inheriting ancestor below a non-inheriting folder', () => {
		expect(findFolderBanner('Areas/Work/Team/note.md', folders)?.image).toBe('areas.png');
	});

	it('does not inherit a non-inheriting mapping into subfolders', () => {
		expect(findFolderBanner('Projects/note.md', folders)?.image).toBe('projects.png');
		expect(findFolderBanner('Projects/Old/note.md', folders)?.image).toBe('root.png');
	});

	it('does not match a sibling folder with the same prefix', () => {
		expect(findFolderBanner('Areas2/note.md', [map('Areas', 'areas.png')])).toBeNull();
	});

	it('keeps the first of two mappings for the same folder', () => {
		expect(findFolderBanner('Areas/note.md', [map('Areas', 'first.png'), map('Areas', 'second.png')])?.image).toBe(
			'first.png',
		);
	});

	it('ignores mappings without an image', () => {
		expect(findFolderBanner('Areas/note.md', [map('', 'root.png'), map('Areas', '')])?.image).toBe('root.png');
	});

	it('returns null when nothing applies', () => {
		expect(findFolderBanner('note.md', [map('Areas', 'areas.png')])).toBeNull();
		expect(findFolderBanner('note.md', [])).toBeNull();
	});
});

describe('chooseBanner', () => {
	const folders = [map('Areas', 'areas.png')];

	it('uses the folder default when the note has no value', () => {
		expect(chooseBanner('Areas/note.md', { kind: 'absent' }, folders)).toEqual({
			kind: 'folder',
			reference: 'areas.png',
			folder: 'Areas',
		});
	});

	it("lets the note's own reference override the folder default", () => {
		expect(chooseBanner('Areas/note.md', { kind: 'reference', reference: 'own.png' }, folders)).toEqual({
			kind: 'note',
			reference: 'own.png',
		});
	});

	it('shows nothing for an opt-out, even with a folder default', () => {
		expect(chooseBanner('Areas/note.md', { kind: 'off' }, folders)).toEqual({ kind: 'none' });
	});

	it('shows nothing for an invalid value instead of falling back', () => {
		expect(chooseBanner('Areas/note.md', { kind: 'invalid', reason: 'x' }, folders)).toEqual({ kind: 'none' });
	});

	it('shows nothing when no folder default applies', () => {
		expect(chooseBanner('note.md', { kind: 'absent' }, folders)).toEqual({ kind: 'none' });
	});
});

describe('resolveImage', () => {
	const files = new Map<string, ImageFileLike>([
		['Assets/header.png', { path: 'Assets/header.png', extension: 'png' }],
		['Assets/photo.JPG', { path: 'Assets/photo.JPG', extension: 'JPG' }],
		['Notes/doc.md', { path: 'Notes/doc.md', extension: 'md' }],
		['Assets/file.pdf', { path: 'Assets/file.pdf', extension: 'pdf' }],
	]);
	const lookup = (reference: string) => files.get(reference) ?? null;

	it('returns an existing image', () => {
		expect(resolveImage('Assets/header.png', 'note.md', lookup)?.path).toBe('Assets/header.png');
	});

	it('accepts image extensions in any case', () => {
		expect(resolveImage('Assets/photo.JPG', 'note.md', lookup)?.path).toBe('Assets/photo.JPG');
	});

	it('returns null for a missing file', () => {
		expect(resolveImage('Assets/missing.png', 'note.md', lookup)).toBeNull();
	});

	it('returns null for files that are not images', () => {
		expect(resolveImage('Notes/doc.md', 'note.md', lookup)).toBeNull();
		expect(resolveImage('Assets/file.pdf', 'note.md', lookup)).toBeNull();
	});

	it('passes the source path to the lookup', () => {
		const seen: string[] = [];
		resolveImage('header.png', 'Areas/note.md', (reference, source) => {
			seen.push(`${reference}@${source}`);
			return null;
		});
		expect(seen).toEqual(['header.png@Areas/note.md']);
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
