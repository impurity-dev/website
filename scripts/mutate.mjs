/**
 * Plants each bug in `mutations.mjs` in a copy of the source and checks that its tests go
 * red. The working tree is only ever read, so stopping this part way leaves nothing
 * behind.
 *
 *   pnpm test:mutations            every bug
 *   pnpm test:mutations blackout   only those whose file or name contains the word
 */
import { spawnSync } from 'node:child_process';
import { cpSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { MUTATIONS } from './mutations.mjs';

const root = resolve(import.meta.dirname, '..');
const wanted = process.argv[2];
const chosen = MUTATIONS.filter((m) => !wanted || `${m.file} ${m.name}`.includes(wanted));
if (!chosen.length) {
	console.error(`no mutation matches "${wanted}"`);
	process.exit(1);
}

const copy = mkdtempSync(join(tmpdir(), 'mutate-'));
const cleanUp = () => rmSync(copy, { recursive: true, force: true });
process.on('exit', cleanUp);
for (const signal of ['SIGINT', 'SIGTERM']) process.on(signal, () => process.exit(130));

for (const name of ['src', 'static', '.svelte-kit']) {
	cpSync(join(root, name), join(copy, name), { recursive: true });
}
for (const name of ['package.json', 'tsconfig.json', 'vite.config.ts', 'svelte.config.js']) {
	cpSync(join(root, name), join(copy, name));
}
symlinkSync(join(root, 'node_modules'), join(copy, 'node_modules'));

// vitest is started directly: pnpm, run here, may try to reinstall the linked packages
const test = (paths) =>
	spawnSync(process.execPath, ['node_modules/vitest/vitest.mjs', '--run', ...paths], {
		cwd: copy,
		encoding: 'utf8',
		timeout: 300_000
	});

// a suite that is already red would "catch" anything
const baseline = test([...new Set(chosen.flatMap((m) => m.tests))]);
if (baseline.status !== 0) {
	console.error(baseline.stdout, baseline.stderr);
	console.error('the tests fail before any bug is planted');
	process.exit(1);
}

let missed = 0;
for (const mutation of chosen) {
	const path = join(copy, mutation.file);
	const original = readFileSync(path, 'utf8');
	const found = original.split(mutation.find).length - 1;
	if (found !== 1) {
		missed++;
		console.log(`STALE   ${mutation.name}: pattern found ${found} times in ${mutation.file}`);
		continue;
	}
	writeFileSync(
		path,
		original.replace(mutation.find, () => mutation.replace)
	);
	const run = test(mutation.tests);
	writeFileSync(path, original);
	// a failing test, or a run that never ends, both count; a run that never started does not
	const failed = /Tests\s+.*?(\d+) failed/.exec(run.stdout ?? '')?.[1];
	const hung = run.error?.code === 'ETIMEDOUT';
	if (run.status !== 0 && (failed || hung)) {
		console.log(`caught  ${mutation.name} (${hung ? 'timed out' : `${failed} red`})`);
	} else {
		missed++;
		console.log(`MISSED  ${mutation.name}${run.status !== 0 ? ' (the run broke instead)' : ''}`);
	}
}
console.log(`\n${chosen.length - missed} of ${chosen.length} planted bugs caught`);
process.exit(missed ? 1 : 0);
