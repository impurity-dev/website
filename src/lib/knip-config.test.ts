import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';

/** knip.jsonc has comments; strip whole-line ones, which is all it uses. */
const config = JSON.parse(
    readFileSync('knip.jsonc', 'utf8')
        .split('\n')
        .filter((line) => !line.trim().startsWith('//'))
        .join('\n')
) as { ignoreExportsUsedInFile: boolean; ignoreIssues: Record<string, string[]> };

describe('knip guard on exports (plan 05)', () => {
    it('fails an export only its own file uses, so a new one nothing imports cannot land', () => {
        expect(config.ignoreExportsUsedInFile).toBe(false);
    });

    it('lets only the unit doors offer what nothing imports yet', () => {
        expect(Object.keys(config.ignoreIssues)).toEqual(['src/lib/**/index.ts']);
    });
});
