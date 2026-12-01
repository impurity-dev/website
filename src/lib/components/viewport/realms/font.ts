import type { Vec3Tuple } from '../shared/math';

/**
 * 5×7 bitmap font for voxel text. Each glyph is 7 rows of 5 columns, top row first;
 * `#` is a lit pixel. Lowercase input is upper-cased; unknown characters render as `?`.
 */
const GLYPH_ROWS: Record<string, string> = {
	A: '.###. #...# #...# ##### #...# #...# #...#',
	B: '####. #...# #...# ####. #...# #...# ####.',
	C: '.###. #...# #.... #.... #.... #...# .###.',
	D: '####. #...# #...# #...# #...# #...# ####.',
	E: '##### #.... #.... ####. #.... #.... #####',
	F: '##### #.... #.... ####. #.... #.... #....',
	G: '.###. #...# #.... #.### #...# #...# .####',
	H: '#...# #...# #...# ##### #...# #...# #...#',
	I: '.###. ..#.. ..#.. ..#.. ..#.. ..#.. .###.',
	J: '..### ...#. ...#. ...#. #..#. #..#. .##..',
	K: '#...# #..#. #.#.. ##... #.#.. #..#. #...#',
	L: '#.... #.... #.... #.... #.... #.... #####',
	M: '#...# ##.## #.#.# #.#.# #...# #...# #...#',
	N: '#...# #...# ##..# #.#.# #..## #...# #...#',
	O: '.###. #...# #...# #...# #...# #...# .###.',
	P: '####. #...# #...# ####. #.... #.... #....',
	Q: '.###. #...# #...# #...# #.#.# #..#. .##.#',
	R: '####. #...# #...# ####. #.#.. #..#. #...#',
	S: '.#### #.... #.... .###. ....# ....# ####.',
	T: '##### ..#.. ..#.. ..#.. ..#.. ..#.. ..#..',
	U: '#...# #...# #...# #...# #...# #...# .###.',
	V: '#...# #...# #...# #...# #...# .#.#. ..#..',
	W: '#...# #...# #...# #.#.# #.#.# #.#.# .#.#.',
	X: '#...# #...# .#.#. ..#.. .#.#. #...# #...#',
	Y: '#...# #...# .#.#. ..#.. ..#.. ..#.. ..#..',
	Z: '##### ....# ...#. ..#.. .#... #.... #####',
	'0': '.###. #...# #..## #.#.# ##..# #...# .###.',
	'1': '..#.. .##.. ..#.. ..#.. ..#.. ..#.. .###.',
	'2': '.###. #...# ....# ...#. ..#.. .#... #####',
	'3': '####. ....# ....# .###. ....# ....# ####.',
	'4': '...#. ..##. .#.#. #..#. ##### ...#. ...#.',
	'5': '##### #.... ####. ....# ....# #...# .###.',
	'6': '.###. #.... #.... ####. #...# #...# .###.',
	'7': '##### ....# ...#. ..#.. .#... .#... .#...',
	'8': '.###. #...# #...# .###. #...# #...# .###.',
	'9': '.###. #...# #...# .#### ....# ....# .###.',
	' ': '..... ..... ..... ..... ..... ..... .....',
	'.': '..... ..... ..... ..... ..... ..... ..#..',
	',': '..... ..... ..... ..... ..... ..#.. .#...',
	'-': '..... ..... ..... ##### ..... ..... .....',
	_: '..... ..... ..... ..... ..... ..... #####',
	'/': '....# ....# ...#. ..#.. .#... #.... #....',
	'&': '.##.. #..#. #.#.. .#... #.#.# #..#. .##.#',
	'+': '..... ..#.. ..#.. ##### ..#.. ..#.. .....',
	'#': '.#.#. .#.#. ##### .#.#. ##### .#.#. .#.#.',
	'@': '.###. #...# #.### #.#.# #.### #.... .###.',
	':': '..... ..#.. ..... ..... ..... ..#.. .....',
	'(': '...#. ..#.. .#... .#... .#... ..#.. ...#.',
	')': '.#... ..#.. ...#. ...#. ...#. ..#.. .#...',
	'[': '.###. .#... .#... .#... .#... .#... .###.',
	']': '.###. ...#. ...#. ...#. ...#. ...#. .###.',
	"'": '..#.. ..#.. .#... ..... ..... ..... .....',
	'!': '..#.. ..#.. ..#.. ..#.. ..#.. ..... ..#..',
	'?': '.###. #...# ....# ...#. ..#.. ..... ..#..',
	'|': '..#.. ..#.. ..#.. ..#.. ..#.. ..#.. ..#..',
	'>': '.#... ..#.. ...#. ....# ...#. ..#.. .#...',
	'<': '...#. ..#.. .#... #.... .#... ..#.. ...#.',
	'*': '..... #.#.# .###. ##### .###. #.#.# .....',
	'=': '..... ..... ##### ..... ##### ..... .....',
	'%': '##..# ##..# ...#. ..#.. .#... #..## #..##',
	$: '..#.. .#### #.#.. .###. ..#.# ####. ..#..',
	'~': '..... ..... .#... #.#.# ...#. ..... .....',
	';': '..... ..#.. ..... ..... ..... ..#.. .#...',
	'"': '.#.#. .#.#. ..... ..... ..... ..... .....'
};

export const GLYPH_WIDTH = 5;
export const GLYPH_HEIGHT = 7;
/** Horizontal advance per character, in pixels. */
export const ADVANCE = 6;
/** Vertical advance per line, in pixels. */
export const LINE_HEIGHT = 9;

/** Lit pixels of a glyph as [column, row-from-top]. */
export const glyphPixels = (char: string): [number, number][] => {
	const rows = (GLYPH_ROWS[char.toUpperCase()] ?? GLYPH_ROWS['?']).split(' ');
	const pixels: [number, number][] = [];
	rows.forEach((row, y) => [...row].forEach((c, x) => c === '#' && pixels.push([x, y])));
	return pixels;
};

export const hasGlyph = (char: string) => char.toUpperCase() in GLYPH_ROWS;

/** Greedy word wrap to at most `maxChars` per line (long words are hard-split). */
export const wrapText = (text: string, maxChars: number): string[] => {
	const lines: string[] = [];
	let line = '';
	for (const word of text.split(/\s+/).filter(Boolean)) {
		const pieces = word.match(new RegExp(`.{1,${Math.max(1, maxChars)}}`, 'g')) ?? [];
		for (const piece of pieces) {
			if (!line) line = piece;
			else if (line.length + 1 + piece.length <= maxChars) line += ` ${piece}`;
			else {
				lines.push(line);
				line = piece;
			}
		}
	}
	if (line) lines.push(line);
	return lines;
};

export type TextLayout = {
	/** Anchor point: centre (or left edge) of the first line's baseline. */
	origin: Vec3Tuple;
	/** Unit vector along a line of text, and unit "up" on the text plane. */
	right: Vec3Tuple;
	up: Vec3Tuple;
	/** World size of one font pixel. */
	pixel: number;
	align?: 'left' | 'center';
};

/** Width in world units of a line of `chars` characters. */
export const textWidth = (chars: number, pixel: number) =>
	chars > 0 ? (chars * ADVANCE - 1) * pixel : 0;

/** Height in world units of `lines` lines of text. */
export const textHeight = (lines: number, pixel: number) =>
	lines > 0 ? ((lines - 1) * LINE_HEIGHT + GLYPH_HEIGHT) * pixel : 0;

/**
 * World positions of every lit pixel of `lines`, laid out on the plane spanned by
 * `right` and `up`. Lines stack downward from `origin`.
 */
export const layoutText = (lines: readonly string[], layout: TextLayout): Vec3Tuple[] => {
	const { origin, right, up, pixel, align = 'center' } = layout;
	const points: Vec3Tuple[] = [];
	lines.forEach((line, li) => {
		const startX = align === 'center' ? -textWidth(line.length, pixel) / 2 : 0;
		[...line].forEach((char, ci) => {
			for (const [px, py] of glyphPixels(char)) {
				const x = startX + (ci * ADVANCE + px + 0.5) * pixel;
				const y = (GLYPH_HEIGHT - 1 - py + 0.5) * pixel - li * LINE_HEIGHT * pixel;
				points.push([
					origin[0] + right[0] * x + up[0] * y,
					origin[1] + right[1] * x + up[1] * y,
					origin[2] + right[2] * x + up[2] * y
				]);
			}
		});
	});
	return points;
};

/**
 * Text basis for a plane whose front faces `normal` (horizontal): text reads
 * left-to-right for a viewer standing on the `normal` side, in Babylon's
 * left-handed coordinates.
 */
export const facingBasis = (normal: Vec3Tuple): { right: Vec3Tuple; up: Vec3Tuple } => {
	const len = Math.hypot(normal[0], normal[2]) || 1;
	const fx = -normal[0] / len;
	const fz = -normal[2] / len;
	// right = up × forward, with forward pointing from the viewer into the plane.
	return { right: [fz, 0, -fx], up: [0, 1, 0] };
};
