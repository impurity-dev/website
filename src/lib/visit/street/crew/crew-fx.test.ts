import { describe, expect, it, vi } from 'vitest';
import { Crew, type CrewView } from './crew-fx';
import { CLEAR, CREW, LASER, LASER_GAIN } from './crew';

const make = (steady = false) => {
    const swarm = { skin: { setActive: vi.fn() }, update: vi.fn() };
    const beams = { vesper: { set: vi.fn() }, orin: { set: vi.fn() } };
    const crew = new Crew({ swarm: swarm as never, beams: beams as never, steady });
    return { crew, swarm, beams };
};
const view = (over: Partial<CrewView> = {}): CrewView => ({ eye: [0, 2, 0], gaze: [0, 2, 100], shown: true, at: 'chase1', thrown: undefined, ...over });

describe('the crew drawn', () => {
    it('are seen only in the chase, and fire nothing out of it', () => {
        const { crew, swarm, beams } = make();
        crew.step(0.1, view({ at: 'cliff', thrown: { at: [0, 2, 20], slot: 9, left: 1.5 } }));
        expect(swarm.skin.setActive).toHaveBeenLastCalledWith(false);
        expect(swarm.update).not.toHaveBeenCalled();
        expect(beams.vesper.set).toHaveBeenLastCalledWith(undefined, 0.1);
    });

    it('hover two of them above, and fire each at a thing in the air in its own time, VESPER first', () => {
        const { crew, swarm, beams } = make();
        crew.step(0.1, view({ thrown: { at: [0, 2, 20], slot: 9, left: CREW.vesper.aimAt + LASER.aim + 0.05 } }));
        expect(swarm.update.mock.calls[0][1]).toHaveLength(2);
        // before VESPER's own moment neither is on
        expect(beams.vesper.set).toHaveBeenLastCalledWith(undefined, 0.1);
        crew.step(0.1, view({ thrown: { at: [0, 2, 20], slot: 9, left: CREW.vesper.aimAt - 0.05 } }));
        expect(beams.vesper.set.mock.calls.at(-1)![0]).toMatchObject({ tint: CREW.vesper.tint.map((c) => c * LASER_GAIN), tip: expect.any(Array) });
        expect(beams.orin.set.mock.calls.at(-1)![0]).toBeUndefined();
        // later, when it is ORIN's turn
        crew.step(0.1, view({ thrown: { at: [0, 2, 20], slot: 9, left: CREW.orin.aimAt - 0.05 } }));
        expect(beams.orin.set.mock.calls.at(-1)![0]).toMatchObject({ tint: CREW.orin.tint.map((c) => c * LASER_GAIN) });
    });

    it('point down the way each advises, in their colour, and turn to it', () => {
        const { crew, swarm, beams } = make();
        crew.points = { orin: [40, 2, 90] };
        crew.step(0.1, view());
        expect(beams.orin.set.mock.calls.at(-1)![0]).toMatchObject({ tip: [40, 2, 90], tint: CREW.orin.tint });
        expect(beams.vesper.set.mock.calls.at(-1)![0]).toBeUndefined();
        const [, orin] = swarm.update.mock.calls.at(-1)![1] as { facing: [number, number] }[];
        expect(orin.facing[0]).toBeGreaterThan(0);
    });

    it('never draw a beam at what is behind you: it is only seen where you look', () => {
        const { crew, beams } = make();
        crew.step(0.1, view({ thrown: { at: [0, 2, -30], slot: 9, left: CREW.vesper.aimAt - 0.05 } }));
        crew.step(0.1, view({ thrown: { at: [0, 2, -30], slot: 9, left: CREW.orin.aimAt - 0.05 } }));
        expect(beams.vesper.set.mock.calls.every(([shape]) => shape === undefined)).toBe(true);
        expect(beams.orin.set.mock.calls.every(([shape]) => shape === undefined)).toBe(true);
    });

    it('now and then take a person ahead, one after the other, who is then gone; never one behind, never twice at once', () => {
        const { crew, beams } = make();
        const cleared: number[] = [];
        crew.cleared = (slot) => void cleared.push(slot);
        const bodies = [
            { slot: 40, at: [0, 2, 30] as [number, number, number] },
            { slot: 41, at: [0, 2, -30] as [number, number, number] }
        ];
        const seen = new Set<string>();
        for (let t = 0; t < 40; t += 0.1) {
            crew.step(0.1, view({ bodies }));
            for (const who of ['vesper', 'orin'] as const) {
                const shape = beams[who].set.mock.calls.at(-1)![0];
                if (shape?.tip?.[2] === 30) seen.add(who);
                if (shape && shape.tip[2] < 0) throw new Error('a beam behind');
            }
        }
        // 40 s holds a few clearings (a gap of 10 to 18 s after the first at 5 s), alternating, always the one in front
        expect(cleared.length).toBeGreaterThanOrEqual(2);
        expect(cleared.length).toBeLessThanOrEqual(Math.ceil(40 / CLEAR.gap[0]));
        expect(new Set(cleared)).toEqual(new Set([40]));
        expect(seen).toEqual(new Set(['vesper', 'orin']));
    });

    it('clear no one under reduced motion, or out of the chase', () => {
        const calm = make(true);
        const cleared = vi.fn();
        calm.crew.cleared = cleared;
        for (let t = 0; t < 30; t += 0.5) calm.crew.step(0.5, view({ bodies: [{ slot: 40, at: [0, 2, 30] }] }));
        expect(cleared).not.toHaveBeenCalled();
        const away = make();
        away.crew.cleared = cleared;
        for (let t = 0; t < 30; t += 0.5) away.crew.step(0.5, view({ at: 'cliff', bodies: [{ slot: 40, at: [0, 2, 30] }] }));
        expect(cleared).not.toHaveBeenCalled();
    });

    it('hang still and fire nothing under reduced motion', () => {
        const { crew, beams, swarm } = make(true);
        crew.step(0.5, view({ thrown: { at: [0, 2, 20], slot: 9, left: CREW.vesper.aimAt - 0.05 } }));
        const first = JSON.stringify(swarm.update.mock.calls[0][1]);
        crew.step(0.5, view({ thrown: { at: [0, 2, 20], slot: 9, left: CREW.vesper.aimAt - 0.05 } }));
        expect(JSON.stringify(swarm.update.mock.calls[1][1])).toBe(first);
        expect(beams.vesper.set.mock.calls.every(([shape]) => shape === undefined)).toBe(true);
    });
});
