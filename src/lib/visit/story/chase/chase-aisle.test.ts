import { describe, expect, it } from 'vitest';
import { AISLE_GAP } from '#lib/visit/story/script/lines';
import { AISLE_FIRST, AISLE_STEPS, ChaseAisle } from './chase-aisle';
import type { ChaseFightSpec } from './chase-fight';

const make = () => {
    const made: ChaseFightSpec[] = [];
    const aisle = new ChaseAisle({ world: { start: (spec) => void made.push(spec) } });
    const pass = (seconds: number) => {
        for (let t = 0; t < seconds - 1e-9; t += 0.1) aisle.tick(0.1);
    };
    return { aisle, made, pass };
};

describe('the wrecked car’s aisle', () => {
    it('is the one that climbs the car, then two foes standing ahead, numbered', () => {
        expect(AISLE_STEPS.map((s) => [s.kind, s.foe])).toEqual([
            ['climb', undefined],
            ['block', 0],
            ['block', 1]
        ]);
    });

    it('holds nothing until the roof has given way, then holds the run until the last is over', () => {
        const { aisle, made, pass } = make();
        pass(AISLE_FIRST + 5);
        expect(aisle.holding).toBe(false);
        expect(made).toEqual([]);
        aisle.begin();
        expect(aisle.holding).toBe(true);
    });

    it('sends the first once the car has slid and the head has looked into the maw, and each next a gap after the last is over', () => {
        const { aisle, made, pass } = make();
        aisle.begin();
        pass(AISLE_FIRST - 0.3);
        expect(made).toHaveLength(0);
        pass(0.5);
        expect(made.map((s) => s.kind)).toEqual(['climb']);
        // nothing comes while it is on
        pass(30);
        expect(made).toHaveLength(1);
        aisle.over();
        pass(AISLE_GAP - 0.3);
        expect(made).toHaveLength(1);
        pass(0.5);
        expect(made.map((s) => s.foe)).toEqual([undefined, 0]);
        aisle.over();
        pass(AISLE_GAP + 0.2);
        expect(made).toHaveLength(3);
        expect(aisle.holding).toBe(true);
        aisle.over();
        expect(aisle.holding).toBe(false);
    });

    it('is let go of when reset, and owns only its own fights', () => {
        const { aisle } = make();
        aisle.begin();
        aisle.reset();
        expect(aisle.holding).toBe(false);
        expect(aisle.owns({ kind: 'climb', at: 0, coming: '' })).toBe(true);
        expect(aisle.owns({ kind: 'block', at: 0, coming: '', foe: 1 })).toBe(true);
        expect(aisle.owns({ kind: 'block', at: 0, coming: '' })).toBe(false);
        expect(aisle.owns({ kind: 'pounce', at: 0, coming: '' })).toBe(false);
    });
});
