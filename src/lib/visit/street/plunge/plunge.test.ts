import { describe, expect, it } from 'vitest';
import { moverAt } from '#lib/engine/voxels/figures/movers';
import { CLIFF } from '#lib/visit/street/town/alive';
import {
    ALLEY,
    FALL_START,
    FRIENDLY,
    friendlyAt,
    holdAt,
    LEG_DIRS,
    LEG_SECONDS,
    PART,
    PLATFORM,
    platformAt,
    plungeFeet,
    plungeLook,
    plungeMove,
    plungeRoll,
    PLUNGE_SECONDS
} from './plunge';
import { stages } from './plunge-stages';
import { GATE, streetPoint } from '#lib/visit/street/layout';

const gap = (a: readonly number[], b: readonly number[]) => Math.hypot(...a.map((v, i) => v - b[i]));

describe('behind the shutter, and down', () => {
    it('runs the alley, stops short of the dropped floor, teeters rocking, then falls', () => {
        expect(plungeFeet(0).phase).toBe('alley');
        expect(plungeFeet(0).feet[2]).toBeLessThan(GATE.s);
        expect(plungeFeet(ALLEY.run - 0.01).feet[2]).toBeGreaterThan(ALLEY.edge);
        expect(plungeFeet(ALLEY.run + 0.3).phase).toBe('teeter');
        // rocking, never over the edge before the floor under it goes
        for (let t = ALLEY.run; t < ALLEY.last; t += 0.05) expect(plungeFeet(t).feet[2]).toBeGreaterThan(ALLEY.edge - 0.5);
        expect(Math.max(...[0.5, 1, 1.5].map((k) => Math.abs(plungeRoll(ALLEY.run + k))))).toBeGreaterThan(0.03);
        expect(plungeRoll(FALL_START + 1)).toBe(0);
        expect(plungeMove(1)).toBeUndefined();
        expect(plungeMove(FALL_START + 0.3)).toBe('fall');
    });

    it('never jumps: the feet and the eyes go smoothly, the whole way down', () => {
        let last = plungeFeet(0).feet;
        let look = plungeLook(0, last);
        for (let t = 1 / 60; t < PLUNGE_SECONDS + 4; t += 1 / 60) {
            const now = plungeFeet(t).feet;
            expect(gap(now, last), `feet at ${t.toFixed(2)}`).toBeLessThan(0.7);
            last = now;
            const aim = plungeLook(t, now);
            expect(gap(aim, look), `look at ${t.toFixed(2)}`).toBeLessThan(9);
            look = aim;
        }
    });

    it('lands on each platform as it comes up, runs up it, holds its top, and leaps off', () => {
        // time to run up it, and time to type at the top
        expect(PART.run).toBeGreaterThanOrEqual(1);
        expect(PART.hold).toBeGreaterThanOrEqual(3);
        for (const i of [0, 1, 2]) {
            const start = FALL_START + i * LEG_SECONDS;
            expect(plungeFeet(start + 0.1).phase).toBe('air');
            const landed = plungeFeet(start + PART.air + 0.01);
            expect(landed.phase).toBe('run');
            // on its surface: the feet a step over it, at its low end
            const low = platformAt(i, start + PART.air);
            expect(landed.feet[1] - low[1]).toBeCloseTo(1.1, 0);
            const top = plungeFeet(holdAt(i) + 0.5);
            expect(top.phase).toBe('hold');
            // up the platform the way it runs, and higher than where it landed
            const [du, ds] = LEG_DIRS[i];
            const ran = [top.feet[0] - landed.feet[0], top.feet[2] - landed.feet[2]];
            expect((ran[0] * du + ran[1] * ds) / PLATFORM.length).toBeGreaterThan(0.9);
            expect(plungeMove(holdAt(i) + 0.5)).toBe('climb');
            expect(plungeFeet(holdAt(i) + PART.hold + 0.4).phase).toBe('jump');
            expect(plungeMove(holdAt(i) + PART.hold + 0.4)).toBe('leap');
        }
    });

    it('shows a friendly portal ahead before each leap, sinking away, and none when not', () => {
        for (const i of [0, 1, 2]) {
            const t0 = holdAt(i) + PART.hold;
            expect(friendlyAt(i, t0 - FRIENDLY.before - 0.2)).toBeUndefined();
            const there = friendlyAt(i, t0 + 0.2)!;
            expect(there.open).toBeGreaterThan(0.9);
            const was = friendlyAt(i, t0)!;
            expect(there.at[1]).toBeLessThan(was.at[1]);
            expect(friendlyAt(i, t0 + PART.jump + FRIENDLY.after + 0.2)).toBeUndefined();
        }
    });

    it('stays in the chasm, never in the city past it, across or along', () => {
        for (let t = 0; t < PLUNGE_SECONDS + 4; t += 0.1) {
            const [u, , s] = plungeFeet(t).feet;
            expect(Math.abs(u)).toBeLessThan(40);
            expect(s).toBeGreaterThan(CLIFF.far + 3);
        }
    });

    it('moves its platforms and portals with the fall, in the world, each only in its time', () => {
        const list = stages();
        expect(list).toHaveLength(6);
        for (const stage of list.filter((s) => s.kind === 'platform')) {
            for (const t of [stage.from + 0.5, (stage.from + stage.to) / 2, stage.to - 0.5]) {
                const [x, y, z] = moverAt(stage.mover, t).at;
                const [u, py, s] = platformAt(stage.part, t);
                const want = streetPoint(s, u, py);
                expect(gap([x, y, z], want), `part ${stage.part} at ${t.toFixed(1)}`).toBeLessThan(0.5);
            }
        }
        for (const stage of list.filter((s) => s.kind === 'portal')) {
            const t = (stage.from + stage.to) / 2;
            const [x, y, z] = moverAt(stage.mover, t).at;
            const there = friendlyAt(stage.part, t)!.at;
            const want = streetPoint(there[2], there[0], there[1]);
            expect(gap([x, y, z], want)).toBeLessThan(0.5);
        }
    });
});
