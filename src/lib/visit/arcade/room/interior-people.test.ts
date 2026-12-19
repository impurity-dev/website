import { describe, expect, it } from 'vitest';
import { ROOM } from './room';
import { PEOPLE } from './interior-people';

describe('the people in the arcade', () => {
    it('is each held in a pose, facing somewhere', () => {
        expect(PEOPLE.length).toBeGreaterThanOrEqual(8);
        for (const p of PEOPLE) expect(Math.hypot(p.faces[0], p.faces[1])).toBeGreaterThan(0.5);
    });

    it('has someone behind the prize counter, working, and some playing', () => {
        const poses = PEOPLE.map((p) => p.pose);

        expect(poses).toContain('work');
        expect(poses).toContain('play');
    });

    it('keeps everyone on the floor or the gallery, inside the room', () => {
        for (const p of PEOPLE) {
            expect(p.at.every(Number.isFinite)).toBe(true);
            expect(p.at[1]).toBeLessThan(ROOM.ceiling);
            expect(p.at[2]).toBeGreaterThan(0);
        }
    });
});
