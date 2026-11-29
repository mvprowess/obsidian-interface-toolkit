// Synthetic fixtures: images are generated here so that no binary file is
// committed, and notes are written by the suites themselves.

import { crc32, deflateSync } from 'node:zlib';

/** A PNG of `width` x `height` with a vertical gradient between two RGB colors. */
export function gradientPng(width, height, top, bottom) {
	const rows = [];
	for (let y = 0; y < height; y++) {
		const t = y / Math.max(1, height - 1);
		const pixel = Buffer.from(top.map((a, i) => Math.round(a + (bottom[i] - a) * t)));
		rows.push(Buffer.concat([Buffer.from([0]), Buffer.concat(Array(width).fill(pixel))]));
	}
	const chunk = (type, data) => {
		const length = Buffer.alloc(4);
		length.writeUInt32BE(data.length);
		const tagged = Buffer.concat([Buffer.from(type, 'ascii'), data]);
		const crc = Buffer.alloc(4);
		crc.writeUInt32BE(crc32(tagged));
		return Buffer.concat([length, tagged, crc]);
	};
	const header = Buffer.alloc(13);
	header.writeUInt32BE(width, 0);
	header.writeUInt32BE(height, 4);
	header.set([8, 2, 0, 0, 0], 8); // 8-bit RGB, no interlace
	return Buffer.concat([
		Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
		chunk('IHDR', header),
		chunk('IDAT', deflateSync(Buffer.concat(rows))),
		chunk('IEND', Buffer.alloc(0)),
	]);
}

export const IMAGES = {
	teal: gradientPng(1200, 300, [69, 133, 136], [40, 40, 40]),
	yellow: gradientPng(1200, 300, [215, 153, 33], [40, 40, 40]),
	purple: gradientPng(1200, 300, [177, 98, 134], [40, 40, 40]),
	green: gradientPng(1200, 300, [104, 157, 106], [40, 40, 40]),
};

/** A note with the given frontmatter lines and a heading. */
export const note = (frontmatter, title) => `---\n${frontmatter}\n---\n\n# ${title}\n\nBody of ${title}.\n`;
