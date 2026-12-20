import { describe, expect, it } from 'vitest';
import { bearing } from '#lib/engine/cameras/head';
import { FRAMED, HeadActor, GESTURES, LASTS, moved, REDUCED, sample } from './gesture';
import type { Pose } from '#lib/engine/cameras/director';

const AHEAD: Pose = { position: [0, 8, 0], target: [10, 8, 0] };
const size = (m: ReturnType<typeof sample>) => Math.max(...Object.values(m).map((v) => Math.abs(v)));
const run = (g: HeadActor, seconds: number, reduced = false) => {
    let last = g.step(0, reduced);
    for (let t = 0; t < seconds; t += 0.02) last = g.step(0.02, reduced);
    return last;
};

describe('a gesture of the head', () => {
    it.each(GESTURES.filter((n) => n !== 'crouch'))('%s starts from still, moves, and ends still', (name) => {
        const times = Array.from({ length: 101 }, (_, i) => (i / 100) * LASTS[name]);
        expect(size(sample(name, 0))).toBeLessThan(0.1);
        expect(Math.max(...times.map((t) => size(sample(name, t))))).toBeGreaterThan(0.05);
        expect(size(sample(name, LASTS[name]))).toBe(0);
        // never so far in a frame that it reads as a jump
        for (let t = 1 / 60; t < LASTS[name]; t += 1 / 60) {
            const [a, b] = [sample(name, t - 1 / 60), sample(name, t)];
            expect(Math.abs(b.pitch - a.pitch) + Math.abs(b.yaw - a.yaw)).toBeLessThan(0.08);
        }
    });

    it('each is its own: leaning in to take, side to side to look, down to dodge, back when hit', () => {
        expect(sample('take', LASTS.take / 2)).toMatchObject({ yaw: 0 });
        expect(sample('take', LASTS.take / 2).ahead).toBeGreaterThan(0.3);
        expect(sample('take', LASTS.take / 2).pitch).toBeLessThan(-0.2);
        expect(sample('sweep', LASTS.sweep * 0.25).yaw).toBeGreaterThan(0.2);
        expect(sample('sweep', LASTS.sweep * 0.75).yaw).toBeLessThan(-0.2);
        expect(sample('dodge', LASTS.dodge / 2).rise).toBeLessThan(-0.2);
        expect(sample('jolt', LASTS.jolt / 2).ahead).toBeLessThan(-0.2);
        expect(sample('solved', LASTS.solved / 2).pitch).toBeGreaterThan(0.1);
    });

    it('moves the eyes by their own height, along the way they face', () => {
        const pose = moved(AHEAD, { yaw: 0, pitch: 0, ahead: 0.5, across: 0, rise: -0.5 }, 6);
        expect(pose.position).toEqual([3, 5, 0]);
        expect(bearing(pose).yaw).toBeCloseTo(0);
        expect(moved(AHEAD, { yaw: 0, pitch: 0, ahead: 0, across: 1, rise: 0 }, 6).position[2]).toBeCloseTo(-6);
    });

    it('stays crouched until released, then gets up', () => {
        const g = new HeadActor();
        g.start('crouch');
        expect(run(g, 30).rise).toBeCloseTo(-0.42);
        g.release();
        expect(run(g, 0.1).rise).toBeLessThan(-0.1);
        expect(run(g, 1).rise).toBeCloseTo(0);
        expect(g.name).toBeUndefined();
    });

    it('is only released from a crouch, and forgets what has finished', () => {
        const g = new HeadActor();
        g.start('take');
        g.release();
        expect(g.name).toBe('take');
        run(g, LASTS.take + 0.1);
        expect(g.name).toBeUndefined();
    });

    it('is much smaller where less motion is asked for', () => {
        const [full, less] = [new HeadActor(), new HeadActor()];
        full.start('take');
        less.start('take');
        const a = run(full, 0.6);
        const b = run(less, 0.6, true);
        expect(b.ahead).toBeCloseTo(a.ahead * REDUCED);
    });
});

describe('the head’s posture machine', () => {
    it('is still, does a gesture when told, and is still again when it is over', () => {
        const g = new HeadActor();
        expect(g.machine.state).toBe('still');
        g.machine.send({ type: 'act', gesture: 'sweep' });
        expect(g.machine.state).toBe('sweep');
        expect(g.name).toBe('sweep');
        g.step(LASTS.sweep + 0.1);
        expect(g.machine.state).toBe('still');
        expect(g.name).toBeUndefined();
    });

    it('is interrupted by another gesture, which begins from its start', () => {
        const g = new HeadActor();
        g.start('take');
        g.step(1);
        g.start('jolt');
        expect(g.machine.state).toBe('jolt');
        const first = g.step(0.01);
        expect(first.ahead).toBeLessThan(0);
        expect(Math.abs(first.ahead)).toBeLessThan(0.02);
    });

    it('holds a crouch until released, then rises out of it to still', () => {
        const g = new HeadActor();
        g.start('crouch');
        g.step(5);
        expect(g.machine.state).toBe('crouch');
        g.release();
        expect(g.machine.state).toBe('rising');
        expect(g.name).toBeUndefined();
        g.step(1);
        expect(g.machine.state).toBe('still');
        // a release with nothing to rise from does nothing
        g.release();
        expect(g.machine.state).toBe('still');
    });

    it('can be told to stop at once, from any state', () => {
        for (const name of GESTURES) {
            const g = new HeadActor();
            g.start(name);
            g.clear();
            expect(g.machine.state, name).toBe('still');
        }
    });
});

describe('the framed moments', () => {
    it('are each their own, and are not made at all under less motion', () => {
        for (const name of FRAMED) {
            const g = new HeadActor();
            g.start(name);
            expect(size(run(g, LASTS[name] / 2, true)), name).toBe(0);
            const h = new HeadActor();
            h.start(name);
            expect(size(run(h, LASTS[name] / 2)), name).toBeGreaterThan(0.05);
        }
        expect(sample('rise', LASTS.rise / 2).pitch).toBeGreaterThan(0.1);
        expect(sample('dive', LASTS.dive / 2).pitch).toBeLessThan(-0.1);
        expect(sample('stare', LASTS.stare / 2).yaw).toBeGreaterThan(0.1);
        expect(sample('tower', LASTS.tower / 2).pitch).toBeGreaterThan(0.2);
    });
});
