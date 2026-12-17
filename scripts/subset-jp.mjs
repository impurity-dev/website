#!/usr/bin/env node
/**
 * Cuts Noto Sans JP down to the characters the street's signs use, for the game to load.
 *
 *   node scripts/subset-jp.mjs <path to NotoSansJP[wght].ttf>
 *
 * The source font is Noto Sans JP from https://github.com/google/fonts (ofl/notosansjp), under
 * the SIL Open Font License 1.1; its licence is kept beside the output as
 * static/fonts/OFL-NotoSansJP.txt. Writes:
 *   static/fonts/noto-sans-jp-subset.woff2   the font, only those characters, weight 700
 *   static/fonts/noto-sans-jp-subset.txt     the characters it holds (a test reads it)
 *
 * The characters are read from the signs in src/lib/visit/street/signage/signs.ts.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import subsetFont from 'subset-font';

const root = fileURLToPath(new URL('..', import.meta.url));
const source = process.argv[2];
if (!source) {
	console.error('usage: node scripts/subset-jp.mjs <NotoSansJP[wght].ttf>');
	process.exit(1);
}

// every quoted string in the signs' file that holds something other than plain ASCII
const signs = readFileSync(`${root}src/lib/visit/street/signage/signs.ts`, 'utf8');
const strings = [...signs.matchAll(/'([^'\n]*)'/g)].map((m) => m[1]);
const wide = [...new Set(strings.filter((s) => /[^\x20-\x7e]/.test(s)).flatMap((s) => [...s]))];
// the signs mix in Latin letters and digits, so those come too
const ascii = Array.from({ length: 0x7f - 0x20 }, (_, i) => String.fromCharCode(0x20 + i));
const characters = [...new Set([...ascii, ...wide])].sort().join('');

const font = await subsetFont(readFileSync(source), characters, {
	targetFormat: 'woff2',
	variationAxes: { wght: 700 }
});
mkdirSync(`${root}static/fonts`, { recursive: true });
writeFileSync(`${root}static/fonts/noto-sans-jp-subset.woff2`, font);
writeFileSync(`${root}static/fonts/noto-sans-jp-subset.txt`, `${characters}\n`);
console.log(`${characters.length} characters, ${(font.length / 1024).toFixed(1)} KB`);
