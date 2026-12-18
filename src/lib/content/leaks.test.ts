import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { LEAKS } from './leaks';

const DIR = new URL('.', import.meta.url);
const FILES = readdirSync(DIR).filter((name) => name.endsWith('.json'));

describe('what the résumé never holds', () => {
    it('catches what it is meant to', () => {
        expect('write to a.b@example.com').toMatch(LEAKS.email);
        expect('call (555) 123-4567').toMatch(LEAKS.phone);
        expect('+1 555-123-4567').toMatch(LEAKS.phone);
        expect('12 Oak Street').toMatch(LEAKS.address);
        expect('2019 - 2023, 3 teams, 40 services').not.toMatch(LEAKS.phone);
    });

    it.each(FILES)('%s has no email, phone number or address', (name) => {
        const text = readFileSync(new URL(name, DIR), 'utf8');
        for (const [what, pattern] of Object.entries(LEAKS)) expect(text, `${name}: ${what}`).not.toMatch(pattern);
    });
});
