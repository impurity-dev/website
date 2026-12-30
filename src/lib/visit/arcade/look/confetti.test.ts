import { describe, expect, it } from 'vitest';
import { PAPER, Piece, ConfettiEmitterBurst } from './confetti';

describe('the confetti', () => {
    it('fires up and across, a burst of paper, the same every time', () => {
        const [a, b] = [new ConfettiEmitterBurst(), new ConfettiEmitterBurst()];
        a.fire([0, 0, 0], [1, 0]);
        b.fire([0, 0, 0], [1, 0]);
        expect(a.pieces).toHaveLength(PAPER.burst);
        expect(a.pieces).toEqual(b.pieces);
        expect(a.pieces.every((p) => p.vel[1] > 10)).toBe(true);
        expect(a.pieces.every((p) => p.vel[0] > 0)).toBe(true);
    });

    it('rises, falls slowly as paper does, and is gone by the end of its flight or at the floor', () => {
        const s = new ConfettiEmitterBurst();
        s.fire([0, 0, 0], [0, 1]);
        s.step(0.5, -50);
        expect(Math.max(...s.pieces.map((p) => p.at[1]))).toBeGreaterThan(3);
        for (let i = 0; i < 100; i++) s.step(0.05, -50);
        // nothing falls faster than four a second, whatever it has fallen from
        expect(s.pieces).toHaveLength(0);
        const low = new ConfettiEmitterBurst();
        low.fire([0, 0, 0], [0, 1]);
        low.step(1, 0.2);
        expect(low.pieces.every((p) => p.at[1] >= 0.2)).toBe(true);
    });

    it('never has more than the pool holds, however many laps are made', () => {
        const s = new ConfettiEmitterBurst();
        for (let i = 0; i < 20; i++) s.fire([0, 0, 0], [1, 0]);
        expect(s.pieces.length).toBeLessThanOrEqual(PAPER.max);
    });

    it('is drawn as flat bits of paper, each with its hue carried in the matrix', () => {
        const s = new ConfettiEmitterBurst();
        s.fire([0, 0, 0], [1, 0], 5);
        const m = new Float32Array(5 * 16);
        s.pieces.forEach((flight, i) => {
            const piece = new Piece();
            piece.set(flight);
            piece.writeMatrix(m, i * 16);
        });
        s.pieces.forEach((p, i) => expect(m[i * 16 + 3]).toBeCloseTo(p.hue));
    });

    it('is nothing until it is set', () => {
        const m = new Float32Array(16).fill(5);
        new Piece().writeMatrix(m, 0);
        expect(m.every((v) => v === 0)).toBe(true);
    });
});
