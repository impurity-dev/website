/**
 * Asks every external link of the site whether it still answers: the `https://` addresses in the
 * built `/resume` and in `src/lib/content/*.json` (what the terminal's files link to). Run by CI
 * after `pnpm build` (docs/features/testing.md). Other people's sites go down, so a link that does
 * not answer is a warning in the job (`::warning::`), never a red build; the script always exits 0.
 * Some sites (LinkedIn) refuse any automated request: that too is only a warning.
 */
import { readdirSync, readFileSync } from 'node:fs';

const CONTENT = 'src/lib/content';
const pattern = /https:\/\/[^\s"'<>)\\]+/g;

const found = new Set(
    readFileSync('build/resume.html', 'utf8')
        .match(/href="(https:\/\/[^"]+)"/g)
        ?.map((h) => h.slice(6, -1)) ?? []
);
for (const name of readdirSync(CONTENT).filter((n) => n.endsWith('.json'))) for (const url of readFileSync(`${CONTENT}/${name}`, 'utf8').match(pattern) ?? []) found.add(url);

const ask = async (url, method) => {
    const response = await fetch(url, {
        method,
        redirect: 'follow',
        signal: AbortSignal.timeout(15_000),
        headers: { 'user-agent': 'Mozilla/5.0 (link check)' }
    });
    return response.status;
};

let broken = 0;
for (const url of [...found].sort()) {
    let status;
    try {
        status = await ask(url, 'HEAD');
        // some servers refuse HEAD
        if (status >= 400) status = await ask(url, 'GET');
    } catch (error) {
        status = String(error.cause?.code ?? error.name);
    }
    const fine = typeof status === 'number' && status < 400;
    if (!fine) broken++;
    console.log(`${fine ? 'ok     ' : 'WARNING'} ${status} ${url}`);
    if (!fine) console.log(`::warning title=link does not answer::${url} answered ${status}`);
}
console.log(`${found.size} links, ${broken} not answering (a warning, not a failure)`);
