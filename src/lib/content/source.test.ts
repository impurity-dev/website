import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { describe, expect, it } from 'vitest';
import { LEAKS } from './leaks';
import { RESUME } from './resume';

/**
 * The content against what it is made from (docs/features/testing.md): the JSON holds nothing
 * empty or out of order, no contact detail is in the source, and the employers, titles and years
 * are the ones `resume.pdf` says. `resume.pdf.txt` is that PDF's text (`scripts/extract-resume.mjs`).
 */
const DIR = new URL('.', import.meta.url).pathname;
const SRC = join(DIR, '../..');
const PDF = readFileSync(join(DIR, 'resume.pdf.txt'), 'utf8');

const files = (dir: string, ext: RegExp): string[] =>
    readdirSync(dir, { withFileTypes: true }).flatMap((entry) => (entry.isDirectory() ? files(join(dir, entry.name), ext) : ext.test(entry.name) ? [join(dir, entry.name)] : []));

describe('every content file', () => {
    const json = files(DIR, /\.json$/).map((path) => ({
        path,
        data: JSON.parse(readFileSync(path, 'utf8')) as unknown
    }));

    const strings = (value: unknown, at: string): [string, string][] =>
        typeof value === 'string' ? [[at, value]] : value && typeof value === 'object' ? Object.entries(value).flatMap(([key, child]) => strings(child, `${at}.${key}`)) : [];

    it.each(json.map(({ path, data }) => [relative(DIR, path), data] as const))('%s holds no empty text', (name, data) => {
        for (const [at, text] of strings(data, name)) expect(text.trim(), at).not.toBe('');
    });

    it('writes every period as a year, or a year to a year or NOW, in order', () => {
        const periods = strings(RESUME, 'resume').filter(([at]) => at.endsWith('.period'));
        expect(periods.length).toBeGreaterThan(4);
        for (const [at, period] of periods) {
            const [, from, to] = /^(\d{4})(?: - (\d{4}|NOW))?$/.exec(period) ?? [];
            expect(from, `${at}: "${period}"`).toBeDefined();
            if (to && to !== 'NOW') expect(Number(to), at).toBeGreaterThanOrEqual(Number(from));
        }
    });
});

describe('the source holds no contact details', () => {
    const code = [...files(join(SRC, 'routes'), /\.(svelte|ts|css)$/), ...files(DIR, /\.(json|md)$/)];

    it.each(code.map((path) => relative(SRC, path)))('%s has no email, phone number or address', (name) => {
        const text = readFileSync(join(SRC, name), 'utf8');
        for (const [what, pattern] of Object.entries(LEAKS)) expect(text, `${name}: ${what}`).not.toMatch(pattern);
    });

    it('looks at the routes and the content', () => {
        expect(code.some((path) => path.includes('routes'))).toBe(true);
        expect(code.length).toBeGreaterThan(15);
    });
});

describe('the content against resume.pdf', () => {
    /** How the content names a place the PDF spells out. */
    const SPELLED: Record<string, string> = {
        'Georgia Tech': 'Georgia Institute of Technology',
        'Univ. of New Hampshire': 'University of New Hampshire'
    };
    /** Where the work is told: what follows Experience, and what follows Education. */
    const work = PDF.split(/^\f?Experience\s*$/m)[1].split(/^\f?Education\s*$/m)[0];
    const learning = PDF.split(/^\f?Education\s*$/m)[1];
    /** The spans of time each place gives, in the order read: an employer's name, then its dates. */
    const spansOf = (text: string, names: string[]) => {
        const spans = new Map<string, { from: number; to: number | 'NOW' }[]>();
        let at = '';
        const read = new RegExp(`^(${names.join('|')})$|(?:[A-Z][a-z]+) (\\d{4}) - (?:[A-Z][a-z]+ (\\d{4})|Present)`, 'gm');
        for (const [, place, from, to] of text.matchAll(read)) {
            if (place) at = place;
            else if (at) spans.set(at, [...(spans.get(at) ?? []), { from: Number(from), to: to ? Number(to) : 'NOW' }]);
        }
        return spans;
    };
    /** Short forms the content uses for a word the PDF writes out. */
    const WRITTEN_OUT: Record<string, string> = { tech: 'technology' };
    const words = (text: string) => (text.toLowerCase().match(/[a-z']{2,}/g) ?? []).map((word) => WRITTEN_OUT[word] ?? word);
    const known = (text: string, source: string) => {
        const have = new Set(words(source));
        return words(text).filter((word) => !['to', 'and', 'of'].includes(word) && !have.has(word));
    };

    const entries = [
        ...RESUME.experience.map((job) => ({
            field: `experience ${job.company}, ${job.role}`,
            place: job.company,
            title: job.role,
            period: job.period,
            source: work,
            names: ['Oracle', 'Liberty Mutual Insurance', 'UNH InterOperability Lab']
        })),
        ...RESUME.education.map((study) => ({
            field: `education ${study.school}, ${study.degree}`,
            place: study.school,
            title: study.degree,
            period: study.period,
            source: learning,
            names: ['Georgia Institute of Technology', 'University of New Hampshire']
        }))
    ];

    it('names each employer and school as the PDF does', () => {
        for (const { field, place } of entries) expect(PDF, field).toContain(SPELLED[place] ?? place);
    });

    it('uses only the words of each title that the PDF uses', () => {
        for (const { field, title, source } of entries) expect(known(title, source), field).toEqual([]);
    });

    /**
     * Entries whose years the PDF does not give, found when this test was written (2026-12-17).
     * The owner decides which side is right; until then they are listed so a new mismatch fails.
     */
    const UNDECIDED = ['experience Liberty Mutual, Staff Engineer (Solutions): 2023 - 2024', 'experience Liberty Mutual, Principal Engineer: 2021 - 2023'];

    it('gives each period the start and end years of a span of that employer in the PDF', () => {
        const mismatches = entries.flatMap(({ field, place, period, source, names }) => {
            const [from, to] = period.split(' - ').map((year) => (year === 'NOW' ? year : Number(year)));
            const name = [...names, ''].find((n) => n.startsWith(SPELLED[place] ?? place)) ?? '';
            const spans = spansOf(source, names).get(name) ?? [];
            const starts = spans.some((span) => span.from === from);
            const ends = to === undefined || spans.some((span) => span.to === to);
            return starts && ends ? [] : [`${field}: ${period}`];
        });
        expect(mismatches).toEqual(UNDECIDED);
    });
});
