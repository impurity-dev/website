/**
 * Guards on a normal `pnpm build` (never the `--mode test` build): the browser tests' hook is not
 * in it, `/resume` stays light, and holds no email, phone number or address.
 * Run by CI after `pnpm build` (docs/features/testing.md).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const BUILD = 'build';
/** Gzipped JS that `/resume` references: the plain page, never the game. */
const RESUME_BUDGET = 200 * 1024;
const HOOKS = ['__experience', '__destinations'];

const walk = (dir) =>
	readdirSync(dir).flatMap((name) => {
		const path = join(dir, name);
		return statSync(path).isDirectory() ? walk(path) : [path];
	});

const failures = [];

for (const file of walk(BUILD).filter((f) => /\.(js|html)$/.test(f))) {
	const text = readFileSync(file, 'utf8');
	for (const hook of HOOKS)
		if (text.includes(hook)) failures.push(`${file} holds the test hook ${hook}`);
}

const html = readFileSync(join(BUILD, 'resume.html'), 'utf8');
const scripts = [...new Set(html.match(/_app\/immutable\/[^"')]+\.js/g) ?? [])];
const size = scripts.reduce((n, s) => n + gzipSync(readFileSync(join(BUILD, s))).length, 0);
console.log(`/resume loads ${scripts.length} scripts, ${(size / 1024).toFixed(0)} KB gzipped`);
if (size > RESUME_BUDGET)
	failures.push(`/resume loads ${size} bytes of JS, over its ${RESUME_BUDGET} budget`);

const { LEAKS } = await import('../src/lib/content/leaks.ts');
const text = html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ');
for (const [what, pattern] of Object.entries(LEAKS))
	if (pattern.test(text)) failures.push(`/resume holds a ${what}`);

if (failures.length) {
	console.error(failures.join('\n'));
	process.exit(1);
}
console.log('build checks passed');
