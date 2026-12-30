/**
 * `eslint-suppressions.json` is the baseline of old breaks of the object-oriented rules: it may
 * only shrink. Fails when a file/rule count is higher than at HEAD (or new). Run by pre-commit.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Every `file: rule` whose count rose, or appeared, from `before` to `after`. */
export const gained = (before, after) => {
    const found = [];
    for (const [file, rules] of Object.entries(after)) {
        for (const [rule, { count }] of Object.entries(rules)) {
            const was = before[file]?.[rule]?.count ?? 0;
            if (count > was) found.push(`${file}: ${rule} ${was} -> ${count}`);
        }
    }
    return found;
};

const main = () => {
    let before;
    try {
        before = JSON.parse(execFileSync('git', ['show', 'HEAD:eslint-suppressions.json'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }));
    } catch {
        return; // not committed yet: this is its first version
    }
    const added = gained(before, JSON.parse(readFileSync('eslint-suppressions.json', 'utf8')));
    if (added.length > 0) {
        console.error(`eslint-suppressions.json gained (it may only shrink; fix the code instead):\n${added.join('\n')}`);
        process.exit(1);
    }
};

if (import.meta.url === pathToFileURL(process.argv[1]).href) main();
