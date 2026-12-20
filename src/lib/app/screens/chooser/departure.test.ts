import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { get } from 'svelte/store';
import type { CardName } from './cards';
import { Departure, LEAVE_MS } from './departure';
import { DissolvePlan, type Box } from '#lib/app/screens/chooser/dissolve/dissolve';
import { Settings } from '#lib/core/runtime/settings';

const box = (left: number): Box => ({
    left,
    top: 0,
    right: left + 100,
    bottom: 100,
    width: 100,
    height: 100
});
const plan = () =>
    new DissolvePlan({
        chosen: 'plain',
        boxes: new Map<CardName, Box>([
            ['hack', box(0)],
            ['plain', box(150)]
        ])
    });

describe('leaving the landing page', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('rests until a card is chosen, then runs the sequence and does what was chosen after it', () => {
        const departure = new Departure({ settings: new Settings({ matches: () => false }) });
        expect(get(departure)).toEqual({ leaving: false, chosen: undefined, plan: undefined });
        const go = vi.fn();
        const made = plan();
        departure.begin('plain', () => made, go);
        expect(get(departure)).toEqual({ leaving: true, chosen: 'plain', plan: made });
        vi.advanceTimersByTime(LEAVE_MS - 1);
        expect(go).not.toHaveBeenCalled();
        vi.advanceTimersByTime(1);
        expect(go).toHaveBeenCalledTimes(1);
    });

    it('leaves only once: a second choice while leaving is ignored', () => {
        const departure = new Departure({ settings: new Settings({ matches: () => false }) });
        const [first, second, prepare] = [vi.fn(), vi.fn(), vi.fn(plan)];
        departure.begin('plain', plan, first);
        departure.begin('hack', prepare, second);
        vi.advanceTimersByTime(LEAVE_MS);
        expect(first).toHaveBeenCalledTimes(1);
        expect(second).not.toHaveBeenCalled();
        expect(prepare).not.toHaveBeenCalled();
        expect(get(departure).chosen).toBe('plain');
    });

    it('under reduced motion does it at once, with no sequence', () => {
        const departure = new Departure({ settings: new Settings({ matches: () => true }) });
        const [go, prepare] = [vi.fn(), vi.fn(plan)];
        departure.begin('hack', prepare, go);
        expect(go).toHaveBeenCalledTimes(1);
        expect(prepare).not.toHaveBeenCalled();
        expect(get(departure).leaving).toBe(false);
    });

    it('does not do what was chosen if the page is gone first', () => {
        const departure = new Departure({ settings: new Settings({ matches: () => false }) });
        const go = vi.fn();
        departure.begin('plain', plan, go);
        departure.dispose();
        vi.advanceTimersByTime(LEAVE_MS * 2);
        expect(go).not.toHaveBeenCalled();
    });
});
