import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { ANGRY, angerAt, Turn, TURN } from './turn';

const origin = [0, 0, 0] as const;

describe('the world turning', () => {
    it('is angry everywhere unless told otherwise: the world as it was', () => {
        const turn = new Turn({ origin: [0, 0, 0] });
        expect(turn.mood).toBe('angry');
        expect(turn.angerAt(0, 0)).toBe(1);
        expect(turn.angerAt(3000, -2000)).toBe(1);
    });

    it('is calm everywhere when calm, even at the tower', () => {
        const turn = new Turn({ origin: [0, 0, 0] });
        turn.set('calm');
        expect(turn.angerAt(0, 0)).toBe(0);
        expect(turn.angerAt(900, 0)).toBe(0);
    });

    it('spreads from the tower out: near turns first, the far world last, at its own pace', () => {
        const turn = new Turn({ origin: [0, 0, 0] });
        turn.set('calm');
        turn.set('turning');
        for (let i = 0; i < 60 * 3; i++) turn.step(1 / 60);
        expect(turn.front).toBeCloseTo(1 + TURN.speed * 3, 0);
        expect(turn.angerAt(50, 0)).toBeGreaterThan(0.9);
        expect(turn.angerAt(900, 0)).toBe(0);
        const between = [100, 200, 300, 400, 500].map((d) => turn.angerAt(d, 0));
        between.slice(1).forEach((a, i) => expect(a).toBeLessThanOrEqual(between[i]));
        for (let i = 0; i < 60 * 60; i++) turn.step(1 / 60);
        expect(turn.mood).toBe('angry');
        expect(turn.front).toBe(ANGRY);
    });

    it('never turns back by itself, and turning an angry world changes nothing', () => {
        const turn = new Turn({ origin: [0, 0, 0] });
        turn.set('turning');
        expect(turn.mood).toBe('angry');
        turn.set('calm');
        turn.set('turning');
        turn.step(1);
        const front = turn.front;
        turn.set('turning');
        expect(turn.front).toBe(front);
    });

    it('is worked out the same way by the shaders', () => {
        const chunk = readFileSync('src/lib/engine/shaders/wgsl/chunks/turn.wgsl', 'utf8');
        expect(chunk).toContain(`TURN_BAND = ${TURN.band.toFixed(1)}`);
        expect(angerAt(500, origin, 500 - TURN.band, 0)).toBe(1);
        expect(angerAt(500, origin, 500, 0)).toBe(0);
    });
});
