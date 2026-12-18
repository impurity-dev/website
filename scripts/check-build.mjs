/**
 * Guards on a normal `pnpm build` (never the `--mode test` build): the browser tests' hook is not
 * in it, `/resume` stays light, the game does not grow unseen, and `/resume` holds no email, phone
 * number or address.
 * Run by CI after `pnpm build` (docs/features/testing.md).
 */
import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join } from 'node:path';
import { gzipSync } from 'node:zlib';

const BUILD = 'build';
/** Gzipped JS that `/resume` references: the plain page, never the game. */
const RESUME_BUDGET = 200 * 1024;
/**
 * The whole build's gzipped JS, and its largest file. Set 2026-12-17 about 10% over what the build
 * was then (650 000 bytes in all, 182 905 the largest). Raising one is a visible edit in a commit,
 * made on purpose: never to make a growing build pass.
 */
const GAME_BUDGET = { total: 700 * 1024, largest: 197 * 1024 };
const HOOKS = ['__experience', '__destinations'];

const walk = (dir) =>
    readdirSync(dir).flatMap((name) => {
        const path = join(dir, name);
        return statSync(path).isDirectory() ? walk(path) : [path];
    });

const failures = [];

for (const file of walk(BUILD).filter((f) => /\.(js|html)$/.test(f))) {
    const text = readFileSync(file, 'utf8');
    for (const hook of HOOKS) if (text.includes(hook)) failures.push(`${file} holds the test hook ${hook}`);
}

const html = readFileSync(join(BUILD, 'resume.html'), 'utf8');
const scripts = [...new Set(html.match(/_app\/immutable\/[^"')]+\.js/g) ?? [])];
const size = scripts.reduce((n, s) => n + gzipSync(readFileSync(join(BUILD, s))).length, 0);
console.log(`/resume loads ${scripts.length} scripts, ${(size / 1024).toFixed(0)} KB gzipped`);
if (size > RESUME_BUDGET) failures.push(`/resume loads ${size} bytes of JS, over its ${RESUME_BUDGET} budget`);

const sizes = walk(join(BUILD, '_app'))
    .filter((f) => f.endsWith('.js'))
    .map((file) => ({ file, bytes: gzipSync(readFileSync(file)).length }))
    .sort((a, b) => b.bytes - a.bytes);
const total = sizes.reduce((n, s) => n + s.bytes, 0);
console.log(`the game is ${(total / 1024).toFixed(0)} KB gzipped in ${sizes.length} files, the largest ${(sizes[0].bytes / 1024).toFixed(0)} KB`);
if (total > GAME_BUDGET.total) failures.push(`the build holds ${total} bytes of JS, over its ${GAME_BUDGET.total} budget`);
if (sizes[0].bytes > GAME_BUDGET.largest) failures.push(`${sizes[0].file} is ${sizes[0].bytes} bytes, over the ${GAME_BUDGET.largest} cap`);

const { LEAKS } = await import('../src/lib/content/leaks.ts');
const text = html.replace(/<script[\s\S]*?<\/script>/g, ' ').replace(/<[^>]+>/g, ' ');
for (const [what, pattern] of Object.entries(LEAKS)) if (pattern.test(text)) failures.push(`/resume holds a ${what}`);

if (failures.length) {
    console.error(failures.join('\n'));
    process.exit(1);
}
console.log('build checks passed');
