import { describe, expect, it } from 'vitest';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { DROP, ENCOUNTER, RUSH, SLIDER, THROWN } from './encounters';
import { Aim, Block, Drop, Perch, Pounce, Rush, Slide, Thrown, type Chaser, type Runner } from './lunges';

const runner: Runner = { you: [0, 0, 0], ahead: [1, 0] };
const pack: Chaser = { at: [-30, 0, 4], facing: [1, 0], walked: 5, glitch: 0.1 };
const far = (a: Vec3Tuple, b: Vec3Tuple) => Math.hypot(a[0] - b[0], a[2] - b[2]);

describe('each way one comes for you is an object that knows its own moves', () => {
    it('an aim says how far and which way, and walks a point along it', () => {
        const aim = new Aim({ from: [0, 0, 0], to: [3, 0, 4] });
        expect(aim.far).toBe(5);
        expect([aim.ux, aim.uz]).toEqual([0.6, 0.8]);
        expect(aim.along([0, 1, 0], 5, 2)).toEqual([3, 2, 4]);
        expect(new Aim({ from: [1, 0, 1], to: [1, 0, 1] }).far).toBe(1);
    });

    it('a pounce crouches where it was, leaps up and over, and lands short of you, never nearer than the clear', () => {
        const pounce = new Pounce();
        const at = (t: number) => ((pounce.t = t), pounce.place({ ...pack }, runner));
        expect(at(0).at).toEqual(pack.at);
        expect(at(2).at[1]).toBeGreaterThan(0.5);
        expect(far(at(4.1).at, runner.you)).toBeCloseTo(ENCOUNTER.clear, 0);
        expect(at(2).whip).toBeGreaterThan(0);
        expect(pounce.stops && pounce.lands && pounce.attacks).toBe(true);
        expect(pounce.struck()).toBeUndefined();
    });

    it('a rush runs in to stand in your reach, and being struck makes it a thrown one that keeps where it came from', () => {
        const rush = new Rush(20);
        rush.t = RUSH.close + 1;
        expect(far(rush.place({ ...pack }, runner).at, runner.you)).toBeCloseTo(RUSH.reach);
        const thrown = rush.struck();
        expect(thrown).toBeInstanceOf(Thrown);
        // charging: it sets out `out` along your way, ahead
        expect(new Rush(20).place({ ...pack }, runner).at[0]).toBeCloseTo(20);
        expect(new Rush(-20).place({ ...pack }, runner).at[0]).toBeCloseTo(-20);
    });

    it('a thrown one goes back, up and down again, tearing, and is neither killed nor landed nor tracked', () => {
        const thrown = new Thrown();
        thrown.t = 0;
        const start = thrown.place({ ...pack }, runner);
        thrown.t = THROWN.seconds;
        const end = thrown.place({ ...pack }, runner);
        expect(far(end.at, runner.you)).toBeGreaterThan(far(start.at, runner.you) + THROWN.far - 1);
        expect(end.glitch).toBe(1);
        expect(end.whip).toBe(0);
        expect([thrown.stops, thrown.lands, thrown.attacks]).toEqual([false, false, false]);
    });

    it('a slide goes in and out of your reach along its period, and cannot be killed', () => {
        const slide = new Slide();
        const at = (t: number) => ((slide.t = t), far(slide.place({ ...pack }, runner).at, runner.you));
        expect(at(0)).toBeCloseTo(SLIDER.far);
        expect(at(SLIDER.period / 2)).toBeCloseTo(SLIDER.near);
        expect(slide.stops).toBe(false);
    });

    it('a blocker waits unseen, and only runs its clock once it is shown', () => {
        const block = new Block({ spot: [30, 0, 0], back: 28 });
        block.step(1, false);
        expect(block.t).toBe(0);
        block.step(1, true);
        expect(block.t).toBe(1);
        block.t = 10;
        expect(block.place({ ...pack }, runner).at[0]).toBeCloseTo(30);
        expect(block.place({ ...pack }, runner).facing[0]).toBeCloseTo(-1);
    });

    it('one on a ledge crouches there out of the pack, drops when let go, and is done once it has fallen', () => {
        const perch = new Perch([-10, 8, 2]);
        expect(perch.perched).toBe(true);
        expect(perch.attacks).toBe(false);
        expect(perch.place({ ...pack }).at).toEqual([-10, 8, 2]);
        const drop = perch.released()!;
        expect(drop).toBeInstanceOf(Drop);
        expect(drop.perched).toBe(false);
        expect(drop.released()).toBeUndefined();
        expect(drop.done).toBe(false);
        drop.step(DROP.seconds, true);
        expect(drop.done).toBe(true);
        expect(drop.place({ ...pack }, runner).at).toEqual(pack.at);
    });

    it('one killed hangs where it was and its clock stops', () => {
        const rush = new Rush();
        rush.step(0.5, true);
        rush.still = true;
        rush.step(0.5, true);
        expect(rush.t).toBeCloseTo(0.5);
    });
});
