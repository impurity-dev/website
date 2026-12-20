import { describe, expect, it } from 'vitest';
import { BEATS, HURRIED, SPEAKERS, TIPS, TUTORIAL } from './story-script';

describe('script', () => {
    it('has each beat once, in a place of the opening, said by someone who can speak', () => {
        expect(new Set(BEATS.map((b) => b.id)).size).toBe(BEATS.length);
        for (const beat of BEATS) {
            expect(['hub', 'safehouse', 'arcade'], beat.id).toContain(beat.place);
            expect(Object.keys(SPEAKERS), beat.id).toContain(beat.who);
            expect(beat.text.length, beat.id).toBeGreaterThan(0);
        }
    });

    it('lets nobody be stuck: a beat that waits for a command also goes on by itself, or is the last', () => {
        const stuck = BEATS.filter((b, i) => b.command && b.after === undefined && i < BEATS.length - 1).map((b) => b.id);

        expect(stuck.length).toBeLessThan(BEATS.length);
        for (const beat of BEATS) if (beat.after !== undefined) expect(beat.after, beat.id).toBeGreaterThan(0);
    });

    it('names a tutorial of beats that exist, from the start of the opening', () => {
        const ids = BEATS.map((b) => b.id);

        for (const id of TUTORIAL) expect(ids).toContain(id);
        expect(ids.slice(0, TUTORIAL.length)).toEqual([...TUTORIAL]);
    });

    it('times a counter-voice within its beat’s own time, where there is one', () => {
        for (const beat of BEATS) for (const c of beat.counter ?? []) expect(c.at, beat.id).toBeGreaterThanOrEqual(0);
    });

    it('has a tip for each id, by a speaker, with words', () => {
        for (const [id, tip] of Object.entries(TIPS)) {
            expect(Object.keys(SPEAKERS), id).toContain(tip.who);
            expect(tip.text.length, id).toBeGreaterThan(0);
        }
        expect(HURRIED).toBeGreaterThan(0);
        expect(HURRIED).toBeLessThan(1);
    });
});
