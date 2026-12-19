import { describe, expect, it } from 'vitest';
import { checkEntry } from './schema';

const any = () => true;
const goodAward = { title: 'BEST', detail: 'OF ALL' };

describe('checkEntry', () => {
    it('passes a whole entry', () => {
        expect(checkEntry('awards', goodAward, 'awards[1]', any)).toEqual([]);
    });

    it('names a missing field, and leaves an optional one out', () => {
        expect(checkEntry('awards', { title: 'BEST' }, 'awards[1]', any)).toEqual([]);
        expect(checkEntry('awards', {}, 'awards[1]', any)).toEqual(['awards[1] > title: missing']);
    });

    it('reports an unknown field by name, but allows `hidden`', () => {
        expect(checkEntry('awards', { ...goodAward, tilte: 'x' }, 'a', any)[0]).toContain('unknown field "tilte"');
        expect(checkEntry('awards', { ...goodAward, hidden: true }, 'a', any)).toEqual([]);
    });

    it('rejects what is not an object', () => {
        expect(checkEntry('awards', [], 'a', any)).toEqual(['a: expected an object']);
        expect(checkEntry('awards', null, 'a', any)).toEqual(['a: expected an object']);
    });

    it('holds text to its length limit', () => {
        const [problem] = checkEntry('awards', { title: 'X'.repeat(31) }, 'a', any);

        expect(problem).toContain('31 characters, the limit is 30');
    });

    it('lists what the 3D font cannot draw, once each', () => {
        const [problem] = checkEntry('awards', { title: 'a~~b' }, 'a', (c) => c !== '~');

        expect(problem).toContain('cannot draw "~"');
        expect(problem?.match(/"~"/g)).toHaveLength(1);
    });

    it('checks a list for its kind, its size and each entry', () => {
        const bio = (value: unknown) => checkEntry('profile', { name: 'N', headline: 'H', focus: 'f', summary: 's', bio: value }, 'p', any);

        expect(bio('text')[0]).toContain('expected a list');
        expect(bio(['a', 'b', 'c', 'd'])[0]).toContain('4 entries, the limit is 3');
        expect(bio(['a', ''])[0]).toContain('bio[2]: expected some text');
    });

    it('keeps an email or phone number out of everything but contact', () => {
        const leaky = { title: 'mail me at a@b.co', detail: 'x' };

        expect(checkEntry('awards', leaky, 'a', any).join()).toContain('email address or phone number');
        expect(checkEntry('contact', { label: 'a@b.co', value: 'v' }, 'c', any)).toEqual([]);
        expect(checkEntry('awards', { title: 'call 555-123-4567' }, 'a', any).join()).toContain('phone number');
    });
});
