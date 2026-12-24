import { describe, expect, it } from 'vitest';
import { BEAM_COLOUR } from './beam-colour';

describe('the deck’s colour', () => {
    it('is a green, over-bright for the shaders and a hex for the page', () => {
        const [r, g, b] = BEAM_COLOUR.hdr;
        expect(g).toBeGreaterThan(b);
        expect(b).toBeGreaterThan(r);
        expect(BEAM_COLOUR.css).toMatch(/^#[0-9a-f]{6}$/);
    });
});
