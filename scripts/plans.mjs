#!/usr/bin/env node
/**
 * The plan board. One file per feature in `docs/plan/<slug>.md`, its state in the front matter:
 *
 *   status: todo | inprogress | reviewing | done
 *
 * `node scripts/plans.mjs`          rewrites the board in `docs/PLAN.md` from the files.
 * `node scripts/plans.mjs --check`  exits 1 listing what is wrong (a file that breaks the rules,
 *                                   or a board that is out of date). `pnpm plans:check`.
 * An optional directory argument checks another folder (used by the tests).
 */
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export const STATES = ['todo', 'inprogress', 'reviewing', 'done'];
export const SECTIONS = ['Goal', 'Spec', 'Tasks', 'Verify', 'Review'];
const LABEL = {
	todo: 'To do',
	inprogress: 'In progress',
	reviewing: 'Reviewing (owner signs off)',
	done: 'Done'
};
const START = '<!-- board:start -->';
const END = '<!-- board:end -->';

/** `---` front matter of `key: value` lines (`needs: [a, b]` is a list), and the body after it. */
export const parse = (text) => {
	const match = /^---\n([\s\S]*?)\n---\n?([\s\S]*)$/.exec(text);
	if (!match) return { meta: {}, body: text };
	const meta = {};
	for (const line of match[1].split('\n')) {
		const at = line.indexOf(':');
		if (at < 0) continue;
		const key = line.slice(0, at).trim();
		const value = line.slice(at + 1).trim();
		meta[key] = value.startsWith('[')
			? value
					.slice(1, -1)
					.split(',')
					.map((item) => item.trim())
					.filter(Boolean)
			: value;
	}
	return { meta, body: match[2] };
};

/** The text under `## <name>` up to the next `## `. */
export const section = (body, name) => {
	const found = new RegExp(`^## ${name}\\b.*\\n([\\s\\S]*?)(?=^## |(?![\\s\\S]))`, 'm').exec(body);
	return found ? found[1] : undefined;
};

const checkboxes = (text) => [...text.matchAll(/^\s*- \[( |x)\]/gm)].map((m) => m[1] === 'x');

export const readPlans = (dir) =>
	readdirSync(dir)
		.filter((name) => name.endsWith('.md'))
		.sort()
		.map((name) => {
			const slug = name.slice(0, -3);
			const { meta, body } = parse(readFileSync(join(dir, name), 'utf8'));
			return { slug, meta, body, title: /^# (.+)$/m.exec(body)?.[1] ?? slug };
		})
		.filter((plan) => plan.meta.status !== undefined || plan.slug !== 'README');

/** Every way the files break the rules; empty when they are sound. */
export const problems = (plans) => {
	const out = [];
	const slugs = new Set(plans.map((plan) => plan.slug));
	for (const plan of plans) {
		const at = `${plan.slug}.md`;
		const { status, needs = [] } = plan.meta;
		if (!STATES.includes(status)) out.push(`${at}: status must be one of ${STATES.join(', ')}`);
		if (!plan.meta.summary) out.push(`${at}: summary is missing`);
		for (const need of needs) if (!slugs.has(need)) out.push(`${at}: needs unknown plan ${need}`);
		for (const name of SECTIONS)
			if (section(plan.body, name) === undefined) out.push(`${at}: no "## ${name}" section`);
		const tasks = checkboxes(section(plan.body, 'Tasks') ?? '');
		if (tasks.length === 0) out.push(`${at}: Tasks has no checkboxes`);
		const open = tasks.filter((done) => !done).length;
		const review = (section(plan.body, 'Review') ?? '').trim();
		if (status === 'todo' && tasks.some(Boolean)) out.push(`${at}: todo, yet a task is ticked`);
		if ((status === 'reviewing' || status === 'done') && open > 0)
			out.push(`${at}: ${status}, yet ${open} task(s) are open`);
		if ((status === 'reviewing' || status === 'done') && review.length < 40)
			out.push(`${at}: ${status} needs its Review written (what changed, what to look at)`);
		if (status === 'done' && !/- \[x\] .*sign-off/i.test(review))
			out.push(`${at}: done needs "- [x] Sign-off" in Review`);
		if (status === 'reviewing' && !/- \[ \] .*sign-off/i.test(review))
			out.push(`${at}: reviewing needs an open "- [ ] Sign-off" in Review`);
	}
	return out;
};

const tally = (plan) => {
	const tasks = checkboxes(section(plan.body, 'Tasks') ?? '');
	return `${tasks.filter(Boolean).length}/${tasks.length}`;
};

/** The board: a table per state, in the order work moves. */
export const board = (plans) => {
	const lines = [];
	for (const state of STATES) {
		const here = plans.filter((plan) => plan.meta.status === state);
		lines.push(`### ${LABEL[state]} (${here.length})`, '');
		if (here.length === 0) {
			lines.push('Nothing.', '');
			continue;
		}
		lines.push(
			'| Plan | Tasks | Blocked by | Summary |',
			'| ---- | ----- | ---------- | ------- |'
		);
		for (const plan of here) {
			const needs = (plan.meta.needs ?? [])
				.filter((need) => plans.find((p) => p.slug === need)?.meta.status !== 'done')
				.map((need) => `[${need}](plan/${need}.md)`)
				.join(', ');
			lines.push(
				`| [${plan.title}](plan/${plan.slug}.md) | ${tally(plan)} | ${needs || '-'} | ${plan.meta.summary ?? ''} |`
			);
		}
		lines.push('');
	}
	return lines.join('\n').trimEnd();
};

/** `PLAN.md`'s text with its board replaced. */
export const withBoard = (text, plans) => {
	const from = text.indexOf(START);
	const to = text.indexOf(END);
	if (from < 0 || to < from) throw new Error(`PLAN.md needs ${START} and ${END}`);
	return `${text.slice(0, from + START.length)}\n\n${board(plans)}\n\n${text.slice(to)}`;
};

if (import.meta.url === `file://${process.argv[1]}`) {
	const check = process.argv.includes('--check');
	const root = resolve(import.meta.dirname, '..');
	const dir = process.argv.slice(2).find((arg) => !arg.startsWith('--')) ?? join(root, 'docs/plan');
	const plans = readPlans(dir);
	const found = problems(plans);
	const file = join(dir, '..', 'PLAN.md');
	if (existsSync(file)) {
		const text = readFileSync(file, 'utf8');
		const next = withBoard(text, plans);
		if (check && next !== text) found.push('PLAN.md board is out of date: run `pnpm plans`');
		if (!check && found.length === 0) writeFileSync(file, next);
	}
	if (found.length > 0) {
		console.error(found.join('\n'));
		process.exit(1);
	}
	if (!check) console.log(`${plans.length} plans on the board`);
}
