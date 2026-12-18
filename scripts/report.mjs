/**
 * Every analysis of the code, in one folder that is not committed (`reports/`, in .gitignore):
 * tests with coverage, ESLint (with SonarJS), the layout (dependency-cruiser), copy-paste (jscpd),
 * dead code (knip), and the mutation score if CI's report has been downloaded there. Writes
 * `reports/index.html`, a page of numbers that links to each tool's own full report.
 *
 *   pnpm report            run them all (about 3 minutes)
 *   pnpm report --quick    leave out the tests, so coverage is the last run's
 */
import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';

const OUT = 'reports';
const quick = process.argv.includes('--quick');
mkdirSync(OUT, { recursive: true });

/** Runs `pnpm exec <args>`; the exit code is a result here, not a reason to stop. */
const run = (name, args, file) => {
    const started = Date.now();
    const done = spawnSync('pnpm', ['exec', ...args], {
        encoding: 'utf8',
        maxBuffer: 1 << 28,
        env: { ...process.env, FORCE_COLOR: '0' }
    });
    if (file) writeFileSync(`${OUT}/${file}`, done.stdout ?? '');
    const seconds = Math.round((Date.now() - started) / 1000);
    console.log(`${done.status === 0 ? 'ok    ' : 'FAILED'} ${name} (${seconds}s)`);
    return { name, ok: done.status === 0, seconds, out: done.stdout ?? '', err: done.stderr ?? '' };
};
const read = (path) => (existsSync(path) ? JSON.parse(readFileSync(path, 'utf8')) : undefined);

const runs = {
    tests: quick ? undefined : run('tests with coverage', ['vitest', '--run', '--coverage'], 'tests.txt'),
    eslint: run('eslint', ['eslint', '.', '-f', 'json'], 'eslint.json'),
    layout: run('layout', ['depcruise', 'src', '--config', 'scripts/dependency-cruiser.mjs', '-T', 'json'], 'depcruise.json'),
    layoutPage: run('layout page', ['depcruise', 'src', '--config', 'scripts/dependency-cruiser.mjs', '-T', 'err-html'], 'depcruise.html'),
    dup: run('copy-paste', ['jscpd', '--reporters', 'html,json', '--output', `${OUT}/jscpd`]),
    knip: run('dead code', ['knip', '--reporter', 'json'], 'knip.json')
};

const esc = (text) => String(text).replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
const pct = (n) => `${(+n).toFixed(1)}%`;

const coverage = read(`${OUT}/coverage/coverage-summary.json`);
const layers = {};
for (const [file, v] of Object.entries(coverage ?? {})) {
    const layer = /src\/lib\/([^/]+)\//.exec(file)?.[1];
    if (!layer || file === 'total') continue;
    const sum = (layers[layer] ??= { covered: 0, total: 0 });
    sum.covered += v.lines.covered;
    sum.total += v.lines.total;
}

const lint = read(`${OUT}/eslint.json`) ?? [];
const byRule = {};
for (const f of lint) for (const m of f.messages) byRule[m.ruleId ?? 'parse'] = (byRule[m.ruleId ?? 'parse'] ?? 0) + 1;
const cruise = read(`${OUT}/depcruise.json`)?.summary;
const jscpd = read(`${OUT}/jscpd/jscpd-report.json`)?.statistics?.total;
const mutation = read(`${OUT}/mutation/mutation.json`);
const mutants = Object.values(mutation?.files ?? {}).flatMap((f) => f.mutants);
const count = (...s) => mutants.filter((m) => s.includes(m.status)).length;

const tile = (title, ok, body, link) =>
    `<section class="${ok === undefined ? '' : ok ? 'ok' : 'bad'}"><h2>${esc(title)}${link ? ` <a href="${link}">full report</a>` : ''}</h2>${body}</section>`;
const table = (rows) => `<table>${rows.map((r) => `<tr>${r.map((c) => `<td>${esc(c)}</td>`).join('')}</tr>`).join('')}</table>`;

const tiles = [
    coverage
        ? tile(
              'Coverage (unit tests)',
              runs.tests?.ok ?? true,
              table([
                  ...['lines', 'statements', 'functions', 'branches'].map((k) => [k, pct(coverage.total[k].pct), `${coverage.total[k].covered} of ${coverage.total[k].total}`]),
                  ...Object.entries(layers).map(([l, s]) => [`${l} (lines)`, pct((100 * s.covered) / s.total), `${s.total} lines`])
              ]),
              'coverage/index.html'
          )
        : tile('Coverage', false, '<p>none yet: run without --quick</p>'),
    tile(
        'ESLint and SonarJS',
        runs.eslint.ok,
        table([
            ['findings', String(Object.values(byRule).reduce((a, b) => a + b, 0))],
            ...Object.entries(byRule)
                .sort((a, b) => b[1] - a[1])
                .slice(0, 10)
        ])
    ),
    tile(
        'Layout (dependency-cruiser)',
        runs.layout.ok,
        table([
            ['modules', String(cruise?.totalCruised ?? '?')],
            ['dependencies', String(cruise?.totalDependenciesCruised ?? '?')],
            ['violations', String(cruise?.error ?? '?')]
        ]),
        'depcruise.html'
    ),
    tile(
        'Copy-paste (jscpd)',
        runs.dup.ok,
        table([
            ['clones', String(jscpd?.clones ?? '?')],
            ['duplicated lines', `${jscpd?.duplicatedLines ?? '?'} (${pct(jscpd?.percentage ?? 0)})`]
        ]),
        'jscpd/html/index.html'
    ),
    tile('Dead code (knip)', runs.knip.ok, `<p>${runs.knip.ok ? 'none' : 'issues: see knip.json'}</p>`, 'knip.json'),
    mutation
        ? tile(
              'Mutation score (Stryker)',
              undefined,
              table([
                  ['mutants', String(mutants.length)],
                  ['killed', String(count('Killed', 'Timeout'))],
                  ['survived', String(count('Survived'))],
                  ['score', pct((100 * count('Killed', 'Timeout')) / Math.max(1, count('Killed', 'Timeout', 'Survived')))]
              ]),
              'mutation/index.html'
          )
        : tile('Mutation score (Stryker)', undefined, '<p>CI only: download its <code>mutation-report</code> artifact into <code>reports/mutation</code>.</p>')
];

writeFileSync(
    `${OUT}/index.html`,
    `<!doctype html><meta charset="utf-8"><title>Code report</title>
<style>body{font:14px system-ui;margin:2rem;background:#111;color:#ddd}h1{font-weight:500}
main{display:grid;grid-template-columns:repeat(auto-fill,minmax(22rem,1fr));gap:1rem}
section{border:1px solid #333;border-left:4px solid #666;padding:.5rem 1rem;background:#181818}
section.ok{border-left-color:#3fb950}section.bad{border-left-color:#f85149}
h2{font-size:15px}h2 a{font-size:12px;margin-left:.5rem;color:#58a6ff}
table{width:100%}td{padding:2px 4px;border-bottom:1px solid #2a2a2a}td+td{text-align:right}</style>
<h1>Code report <small>${new Date().toISOString().slice(0, 16).replace('T', ' ')}${quick ? ' (tests not re-run)' : ''}</small></h1>
<main>${tiles.join('')}</main>`
);
console.log(`\n${OUT}/index.html`);
process.exit(Object.values(runs).every((r) => !r || r.ok) ? 0 : 1);
