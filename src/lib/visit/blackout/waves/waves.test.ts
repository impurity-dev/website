import { describe, expect, it } from 'vitest';
import { REWARDS } from '#lib/kit/rewards/rewards';
import { capacity, FLOOD, WAVES } from './waves';

describe('WAVES', () => {
    it('has each wave its own id, with a title, an alarm and a lesson', () => {
        expect(new Set(WAVES.map((w) => w.id)).size).toBe(WAVES.length);
        for (const wave of WAVES) {
            expect(wave.title.length, wave.id).toBeGreaterThan(0);
            expect(wave.alarm.length, wave.id).toBeGreaterThan(0);
            expect(wave.lesson.length, wave.id).toBeGreaterThan(0);
            expect(
                REWARDS.map((r) => r.id),
                wave.id
            ).toContain(wave.relates);
        }
    });

    it('begins unsolved, doing some harm, with something to choose', () => {
        for (const wave of WAVES) {
            const state = wave.init();

            expect(wave.solved(state), wave.id).toBe(false);
            expect(wave.harm(state), wave.id).toBeGreaterThanOrEqual(0);
            expect(wave.actions.length, wave.id).toBeGreaterThan(1);
            expect(new Set(wave.actions.map((a) => a.id)).size, wave.id).toBe(wave.actions.length);
        }
    });

    it('starts afresh each time, never sharing a state between plays', () => {
        for (const wave of WAVES) expect(wave.init(), wave.id).not.toBe(wave.init());
    });

    it('hints at an action that exists, from the start', () => {
        for (const wave of WAVES)
            expect(
                wave.actions.map((a) => a.id),
                wave.id
            ).toContain(wave.hint(wave.init()));
    });

    it('shows gauges and nodes of the state, each in a tone', () => {
        for (const wave of WAVES) {
            const state = wave.init();

            expect(wave.gauges(state).length, wave.id).toBeGreaterThan(0);
            for (const g of wave.gauges(state)) expect(['good', 'warn', 'bad']).toContain(g.tone);
            expect(new Set(wave.nodes(state).map((n) => n.id)).size, wave.id).toBe(wave.nodes(state).length);
        }
    });

    it('does nothing by itself in no time', () => {
        for (const wave of WAVES) {
            const state = wave.init();
            wave.tick(state, 0);

            expect(wave.solved(state), wave.id).toBe(false);
        }
    });
});

describe('the flood', () => {
    it('can take no more than its partitions’ worth, however many consumers there are', () => {
        expect(capacity({ consumers: 1 })).toBe(FLOOD.each);
        expect(capacity({ consumers: FLOOD.partitions })).toBe(FLOOD.partitions * FLOOD.each);
        expect(capacity({ consumers: FLOOD.partitions * 4 })).toBe(FLOOD.partitions * FLOOD.each);
    });
});
