import { describe, expect, it } from 'vitest';
import { GameLoop, FIXED_STEP } from './game-loop';

describe('GameLoop', () => {
    it('clamps a stalled frame to the longest step', () => {
        const loop = new GameLoop({ maxStep: 0.1 });
        const seen: number[] = [];
        loop.frame.add('x', (dt) => seen.push(dt));
        expect(loop.advance(30)).toBe(0.1);
        loop.advance(-1);
        expect(seen).toEqual([0.1, 0]);
    });

    it('runs the fixed systems in whole steps, whatever the frame rate', () => {
        const slow = new GameLoop({ fixedStep: FIXED_STEP });
        const fast = new GameLoop({ fixedStep: FIXED_STEP });
        let slowTime = 0;
        let fastTime = 0;
        slow.fixed.add('s', (dt) => (slowTime += dt));
        fast.fixed.add('f', (dt) => (fastTime += dt));
        for (let i = 0; i < 10; i++) slow.advance(0.1);
        for (let i = 0; i < 100; i++) fast.advance(0.01);
        expect(slowTime).toBeCloseTo(1, 1);
        expect(fastTime).toBeCloseTo(1, 1);
        expect(Math.abs(slowTime - fastTime)).toBeLessThan(FIXED_STEP);
    });

    it('carries the part of a step it cannot yet take', () => {
        const loop = new GameLoop({ fixedStep: 0.1 });
        const steps: number[] = [];
        loop.fixed.add('s', (dt) => steps.push(dt));
        loop.advance(0.06);
        expect(steps).toEqual([]);
        loop.advance(0.06);
        expect(steps).toEqual([0.1]);
    });

    it('takes three steps of a 60th for 0.05 seconds', () => {
        const loop = new GameLoop({ fixedStep: FIXED_STEP });
        let n = 0;
        loop.fixed.add('s', () => n++);
        loop.advance(0.05);
        expect(n).toBe(3);
    });

    it('takes no more than the clamp in a frame, however long the stall', () => {
        const loop = new GameLoop({ fixedStep: FIXED_STEP, maxStep: 0.1 });
        let total = 0;
        loop.fixed.add('s', (dt) => (total += dt));
        loop.advance(60);
        expect(total).toBeLessThanOrEqual(0.1 + 1e-9);
    });

    it('runs the fixed systems before the frame ones', () => {
        const loop = new GameLoop({ fixedStep: 0.05 });
        const ran: string[] = [];
        loop.frame.add('draw', () => ran.push('draw'));
        loop.fixed.add('sim', () => ran.push('sim'));
        loop.advance(0.05);
        expect(ran).toEqual(['sim', 'draw']);
    });

    it('has no fixed steps unless asked', () => {
        const loop = new GameLoop();
        let n = 0;
        loop.fixed.add('s', () => n++);
        loop.advance(1);
        expect(n).toBe(0);
    });
});
