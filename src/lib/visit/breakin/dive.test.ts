import { describe, expect, it } from 'vitest';
import { COVERED, DIVE, diveAt, HANDOFF } from './dive';

const at = (t: number) => diveAt(t);

describe('the dive through the screen', () => {
    it('opens from the screen and has eaten the room by the time it is covered', () => {
        expect(at(0).open).toBe(0);
        expect(at(COVERED).open).toBe(1);
        expect(at(COVERED).alpha).toBe(1);
        expect(at(COVERED).white).toBe(0);
    });

    it('turns from falling text, to waves, to squares, in that order', () => {
        const lead = (t: number) => {
            const { matrix, wave, squares } = at(t);
            return matrix >= wave && matrix >= squares ? 'matrix' : wave >= squares ? 'wave' : 'squares';
        };
        const seen: string[] = [];
        for (let t = 0; t < HANDOFF; t += 0.05) if (seen.at(-1) !== lead(t)) seen.push(lead(t));
        expect(seen).toEqual(['matrix', 'wave', 'squares']);
    });

    it('holds its squares until it hands over, then thins away onto what is behind it', () => {
        expect(at(HANDOFF)).toMatchObject({ squares: 1, alpha: 1, white: 0 });
        expect(at((HANDOFF + DIVE.total) / 2).alpha).toBeLessThan(1);
        expect(at(DIVE.total)).toMatchObject({ alpha: 0, white: 0, done: true });
        expect(at(DIVE.total - 0.1).done).toBe(false);
    });

    it('never jumps from one frame to the next', () => {
        for (let t = 1 / 60; t < DIVE.total; t += 1 / 60) {
            const [a, b] = [at(t - 1 / 60), at(t)];
            for (const k of ['open', 'matrix', 'wave', 'squares', 'alpha'] as const) expect(Math.abs(b[k] - a[k]), `${k} at ${t}`).toBeLessThan(0.1);
        }
    });

    it('is a short fade from white where less motion is asked for', () => {
        expect(diveAt(0, true)).toMatchObject({ speed: 0, white: 1, done: false });
        expect(diveAt(DIVE.reduced, true)).toMatchObject({ white: 0, done: true });
    });
});
