import { describe, expect, it } from 'vitest';
import { cardOf, CARDS } from './cards';

describe('CARDS', () => {
    it('has the three cards, each once, with a word of its own that chooses it', () => {
        expect(CARDS.map((c) => c.name)).toEqual(['plain', 'hack', 'soon']);
        expect(new Set(CARDS.map((c) => c.command)).size).toBe(CARDS.length);
    });

    it('colours each as `r g b` for the glows, and `#rrggbb` for the canvas, and the two agree', () => {
        for (const card of CARDS) {
            expect(card.tint, card.name).toMatch(/^#[0-9a-f]{6}$/);
            const rgb = card.rgb.split(' ').map(Number);

            expect(rgb, card.name).toHaveLength(3);
            expect(`#${rgb.map((n) => n.toString(16).padStart(2, '0')).join('')}`, card.name).toBe(card.tint);
        }
    });

    it('recommends the plain résumé to recruiters, and keeps the third for later', () => {
        expect(cardOf('plain').tag).toContain('recruiters');
        expect(cardOf('soon').tag).toBe('Coming soon');
        expect(cardOf('hack').command).toBe('hack');
    });

    it('lists each for the terminal in a line that names it', () => {
        for (const card of CARDS) expect(card.listing.startsWith(card.title), card.name).toBe(true);
    });

    it('lights each to some brightness, the red one the most', () => {
        for (const card of CARDS) expect(card.restBrightness, card.name).toBeGreaterThan(0);
        expect(cardOf('hack').restBrightness).toBe(Math.max(...CARDS.map((c) => c.restBrightness)));
    });

    it('finds a card by name', () => {
        for (const card of CARDS) expect(cardOf(card.name)).toBe(card);
    });
});
