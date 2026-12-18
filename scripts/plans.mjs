#!/usr/bin/env node
/**
 * The plan board. One file per feature in `docs/plan/<slug>.md`, its state in the front matter.
 * Every plan's file is `NN-<slug>.md`, NN its number (`03-ward-views.md`), in `docs/plan/` while
 * open and in `docs/plan/done/` once done (`done/03-ward-views.md`); `pnpm plans` renames
 * the files and the links to them when the numbers change. `needs:` names the slug, no number; a
 * plan that is finished is deleted (owner, 2026-12-15), and a need with no file is met.
 *
 *   status: todo | inprogress | reviewing | done
 *   priority: 1, 2, 3 ...   (every plan has one. Open plans: the queue, 1 is next, none shared.
 *                            A done plan keeps its number as its permanent id, none shared
 *                            among the done; an open and a done plan may share a number)
 *
 * `node scripts/plans.mjs`          rewrites the board in `docs/PLAN.md` from the files.
 * `node scripts/plans.mjs --check`  exits 1 listing what is wrong (a file that breaks the rules,
 *                                   or a board that is out of date). `pnpm plans:check`.
 * An optional directory argument checks another folder (used by the tests).
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import { basename, dirname, join, relative, resolve } from 'node:path';

export const STATES = ['todo', 'inprogress', 'reviewing', 'done'];
export const SECTIONS = ['Goal', 'Spec', 'Tasks', 'Verify', 'Review'];
const LABEL = {
    todo: 'To do',
    inprogress: 'In progress',
    reviewing: 'Reviewing',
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

const checkboxes = (text) => [...text.matchAll(/^\s*- \[([ x])\]/gm)].map((m) => m[1] === 'x');

/** Names relative to `dir`: `06-x.md` for the open plans, `done/06-x.md` for the done. */
export const readPlans = (dir) =>
    [
        ...readdirSync(dir).filter((name) => name.endsWith('.md')),
        ...(existsSync(join(dir, 'done'))
            ? readdirSync(join(dir, 'done'))
                  .filter((name) => name.endsWith('.md'))
                  .map((name) => `done/${name}`)
            : [])
    ]
        .sort()
        .map((name) => {
            const slug = basename(name, '.md').replace(/^\d+-/, '');
            const { meta, body } = parse(readFileSync(join(dir, name), 'utf8'));
            return { slug, name, meta, body, title: /^# (.+)$/m.exec(body)?.[1] ?? slug };
        })
        .filter((plan) => plan.meta.status !== undefined || plan.slug !== 'README');

/** The path a plan should have: its number, then its slug; in `done/` once done. */
export const fileOf = (plan) => {
    const priority = Number(plan.meta.priority);
    const numbered = Number.isInteger(priority) && priority >= 1;
    const folder = plan.meta.status === 'done' ? 'done/' : '';
    return `${folder}${numbered ? String(priority).padStart(2, '0') + '-' : ''}${plan.slug}.md`;
};

/** Every way the files break the rules; empty when they are sound. */
export const problems = (plans) => {
    const out = [];
    for (const plan of plans) {
        const at = plan.name;
        const { status, needs = [] } = plan.meta;
        if (fileOf(plan) !== plan.name) out.push(`${at}: should be named ${fileOf(plan)}: run \`pnpm plans\``);
        if (!STATES.includes(status)) out.push(`${at}: status must be one of ${STATES.join(', ')}`);
        if (!plan.meta.summary) out.push(`${at}: summary is missing`);
        {
            const priority = Number(plan.meta.priority);
            const finished = status === 'done';
            if (!Number.isInteger(priority) || priority < 1) out.push(`${at}: priority must be a whole number from 1 (every plan has a number)`);
            else {
                if (plans.some((p) => p !== plan && (p.meta.status === 'done') === finished && Number(p.meta.priority) === priority))
                    out.push(`${at}: priority ${priority} is shared with another ${finished ? 'done' : 'open'} plan`);
                for (const need of finished ? [] : needs) {
                    const before = plans.find((p) => p.slug === need);
                    if (before && before.meta.status !== 'done' && Number(before.meta.priority) >= priority)
                        out.push(`${at}: priority ${priority} is not after ${need} (${before.meta.priority}), which it needs`);
                }
            }
        }
        for (const name of SECTIONS) if (section(plan.body, name) === undefined) out.push(`${at}: no "## ${name}" section`);
        const tasks = checkboxes(section(plan.body, 'Tasks') ?? '');
        if (tasks.length === 0) out.push(`${at}: Tasks has no checkboxes`);
        const open = tasks.filter((done) => !done).length;
        const review = (section(plan.body, 'Review') ?? '').trim();
        if (status === 'todo' && tasks.some(Boolean)) out.push(`${at}: todo, yet a task is ticked`);
        if ((status === 'reviewing' || status === 'done') && open > 0) out.push(`${at}: ${status}, yet ${open} task(s) are open`);
        if ((status === 'reviewing' || status === 'done') && review.length < 40) out.push(`${at}: ${status} needs its Review written (what changed, what to look at)`);
    }
    return out;
};

const tally = (plan) => {
    const tasks = checkboxes(section(plan.body, 'Tasks') ?? '');
    return `${tasks.filter(Boolean).length}/${tasks.length}`;
};

const rank = (plan) => Number(plan.meta.priority);
const byPriority = (a, b) => rank(a) - rank(b) || a.slug.localeCompare(b.slug);
const blockedBy = (plan, plans) =>
    (plan.meta.needs ?? [])
        // a finished plan's file is deleted: a need with no file is met
        .filter((need) => plans.some((p) => p.slug === need && p.meta.status !== 'done'))
        .map((need) => `[${need}](plan/${fileOf(plans.find((p) => p.slug === need))})`)
        .join(', ') || '-';

/** The board: the queue of open plans by number, then a table per state, in the order work moves. */
export const board = (plans) => {
    const lines = [];
    const open = plans.filter((plan) => plan.meta.status !== 'done').sort(byPriority);
    lines.push(`### Queue: what is next (${open.length})`, '', '| # | Plan | State | Blocked by |', '| - | ---- | ----- | ---------- |');
    for (const plan of open)
        lines.push(`| ${plan.meta.priority} | [${plan.title}](plan/${fileOf(plan)}) | ${LABEL[plan.meta.status] ?? plan.meta.status} | ${blockedBy(plan, plans)} |`);
    lines.push('');
    for (const state of STATES) {
        const here = plans.filter((plan) => plan.meta.status === state).sort(byPriority);
        lines.push(`### ${LABEL[state]} (${here.length})`, '');
        if (here.length === 0) {
            lines.push('Nothing.', '');
            continue;
        }
        lines.push('| # | Plan | Tasks | Blocked by | Summary |', '| - | ---- | ----- | ---------- | ------- |');
        for (const plan of here)
            lines.push(`| ${plan.meta.priority} | [${plan.title}](plan/${fileOf(plan)}) | ${tally(plan)} | ${blockedBy(plan, plans)} | ${plan.meta.summary ?? ''} |`);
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

/** Rename each file to its numbered name, and mend every link to it in the docs. */
const renameAll = (dir, plans) => {
    const moves = plans.filter((plan) => fileOf(plan) !== plan.name);
    if (moves.length === 0) return;
    const docsRoot = join(dir, '..');
    const docs = [join(docsRoot, '..', 'AGENTS.md')];
    const walk = (at) => {
        for (const entry of readdirSync(at, { withFileTypes: true })) {
            const path = join(at, entry.name);
            if (entry.isDirectory()) walk(path);
            else if (entry.name.endsWith('.md')) docs.push(path);
        }
    };
    for (const plan of moves) {
        const [from, to] = [join(dir, plan.name), join(dir, fileOf(plan))];
        mkdirSync(dirname(to), { recursive: true });
        renameSync(from, to);
        if (dirname(from) !== dirname(to)) {
            // the file changed folder: its relative links must still reach the same targets
            writeFileSync(
                to,
                readFileSync(to, 'utf8').replace(/\]\(([^)#\s:]+)(#[^)\s]*)?\)/g, (all, link, hash = '') =>
                    link.startsWith('/') ? all : `](${relative(dirname(to), join(dirname(from), link))}${hash})`
                )
            );
        }
    }
    walk(docsRoot);
    for (const path of docs.filter(existsSync)) {
        let text = readFileSync(path, 'utf8');
        const before = text;
        for (const plan of plans) {
            // a path through `plan/`, in a link or in prose
            text = text.replace(new RegExp(`plan/(done/)?(d?\\d+-)?${plan.slug}\\.md`, 'g'), `plan/${fileOf(plan)}`);
        }
        if (dirname(path) === dir || dirname(path) === join(dir, 'done'))
            // a plan's link to a sibling, relative to where each now sits
            text = text.replace(/\]\(((?:\.\.\/|done\/)*)(?:d?\d+-)?([\w-]+)\.md/g, (all, _up, slug) => {
                const target = plans.find((plan) => plan.slug === slug);
                return target ? `](${relative(dirname(path), join(dir, fileOf(target)))}` : all;
            });
        if (text !== before) writeFileSync(path, text);
    }
};

if (import.meta.url === `file://${process.argv[1]}`) {
    const check = process.argv.includes('--check');
    const root = resolve(import.meta.dirname, '..');
    const dir = process.argv.slice(2).find((arg) => !arg.startsWith('--')) ?? join(root, 'docs/plan');
    let plans = readPlans(dir);
    if (!check && problems(plans).every((line) => line.includes('should be named'))) {
        renameAll(dir, plans);
        plans = readPlans(dir);
    }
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
