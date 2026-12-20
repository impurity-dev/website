import { describe, expect, it } from 'vitest';
import { BLOCKED, BOUGHT, COMES, FIGHT_LINES, HARMLESS, HUSKED, LOOKS_BACK, REPRIEVE, SLIDER_GAP } from './lines';
import { BEATS } from './story-script';

describe('lines', () => {
    it('keeps the harmless and blocked answers distinct and not empty', () => {
        for (const list of [HARMLESS, BLOCKED]) {
            expect(list.length).toBeGreaterThan(2);
            expect(new Set(list.map((l) => JSON.stringify(l))).size).toBe(list.length);
        }
    });

    it('says how each kind of fight ends, every way it can', () => {
        for (const [kind, lines] of Object.entries(FIGHT_LINES)) {
            expect(Object.keys(lines).sort(), kind).toEqual(['error', 'evaded', 'killed', 'spared', 'struck']);
            expect(Object.keys(COMES)).toContain(kind);
        }
    });

    it('names husked beats and looks-back beats that are in the script', () => {
        const ids = BEATS.map((b) => b.id as string);

        for (const id of [...HUSKED, ...LOOKS_BACK]) expect(ids).toContain(id);
    });

    it('buys real time per kill, and leaves some reprieve and a gap between sliders', () => {
        expect(BOUGHT).toBeGreaterThan(0);
        expect(REPRIEVE).toBeGreaterThan(0);
        expect(SLIDER_GAP).toBeGreaterThan(0);
    });
});
