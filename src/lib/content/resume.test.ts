import { describe, expect, it } from 'vitest';
import { buildResume, ContentError, RESUME, type RawContent } from './resume';

const raw = (patch: Partial<RawContent> = {}): RawContent => ({ ...RESUME, ...patch });

const problemsIn = (patch: Partial<RawContent>) => {
    try {
        buildResume(raw(patch));
    } catch (error) {
        if (error instanceof ContentError) return error.problems.join('\n');
        throw error;
    }
    return '';
};

describe('the site content', () => {
    // importing RESUME already runs every check against the real JSON files
    it('passes its checks and fills every section', () => {
        for (const [section, value] of Object.entries(RESUME)) {
            if (section !== 'profile') expect(value, section).not.toHaveLength(0);
        }
    });

    it('holds no placeholders', () => {
        expect(JSON.stringify(RESUME)).not.toMatch(/placeholder|YOUR |COMPANY ONE|example\.com/i);
    });
});

describe('buildResume', () => {
    it('picks up a new entry with no code changes', () => {
        const awards = [...RESUME.awards, { title: 'Hackathon Winner', detail: '2026' }];
        expect(buildResume(raw({ awards })).awards.at(-1)!.title).toBe('Hackathon Winner');
    });

    it('leaves out hidden entries', () => {
        const awards = [{ title: 'Quiet one', hidden: true }, { title: 'Loud one' }];
        expect(buildResume(raw({ awards })).awards).toEqual([{ title: 'Loud one' }]);
    });

    it('names a misspelled field and the one that is now missing', () => {
        const problems = problemsIn({ awards: [{ titel: 'Eagle Scout' }] });
        expect(problems).toContain('awards.json > entry 1: unknown field "titel"');
        expect(problems).toContain('awards.json > entry 1 > title: missing');
    });

    it('reports text that is too long, and too many items', () => {
        const skills = [{ category: 'Languages', label: 'x'.repeat(19), items: Array(21).fill('x'.repeat(45)) }];
        const problems = problemsIn({ skills });
        expect(problems).toContain('label: 19 characters, the limit is 18');
        expect(problems).toContain('items: 21 entries, the limit is 20');
        expect(problems).toContain('items[1]: 45 characters, the limit is 44');
    });

    it('reports characters the voxel font lacks', () => {
        expect(problemsIn({ awards: [{ title: 'Dean’s List' }] })).toContain('cannot draw "’"');
    });

    it('keeps email addresses and phone numbers off every section but contact', () => {
        expect(problemsIn({ awards: [{ title: 'me@site.dev' }] })).toContain('email address or phone');
        expect(problemsIn({ experience: [{ ...RESUME.experience[0], more: ['call 555-123-4567'] }] })).toContain('email address or phone');
        expect(problemsIn({ contact: [{ label: 'Email', value: 'jobs@site.dev' }] })).toBe('');
    });

    it('rejects a section that is not a list', () => {
        expect(problemsIn({ projects: {} })).toContain('projects.json: expected a list');
    });
});
