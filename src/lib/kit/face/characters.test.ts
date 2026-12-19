import { describe, expect, it } from 'vitest';
import { SPEAKER_IDS } from '#lib/content/speakers';
import { designOf } from './characters';

describe('designOf', () => {
    it('has a design for every speaker, every colour a hex colour', () => {
        for (const who of SPEAKER_IDS) {
            const { trait, ...colours } = designOf(who);

            expect(trait.length).toBeGreaterThan(0);
            for (const colour of Object.values(colours)) expect(colour).toMatch(/^#[0-9a-f]{6}$/i);
        }
    });

    it('draws WINSLOW the same before and after he is overrun, but with red taking over', () => {
        expect(designOf('butler').trait).toBe(designOf('overrun').trait);
        expect(designOf('overrun').eye).not.toBe(designOf('butler').eye);
    });
});
