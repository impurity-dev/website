import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { get } from 'svelte/store';
import type { CardName } from './cards';
import { Choice } from './choice';
import { Departure, LEAVE_MS } from './departure';
import type { Box } from '#lib/app/screens/chooser/dissolve/dissolve';
import { GpuCheck } from '#lib/app/screens/chooser/gpu/gpu-check';
import { CardRegistry } from './chooser-registry';
import { Settings } from '#lib/core/runtime/settings';

const box = (left: number): Box => ({
    left,
    top: 0,
    right: left + 100,
    bottom: 100,
    width: 100,
    height: 100
});
/** A card on the page that can say where it is and take style properties. */
const element = (left: number) => {
    const properties = new Map<string, string>();
    const el = {
        getBoundingClientRect: () => box(left),
        style: { setProperty: (name: string, value: string) => properties.set(name, value) }
    } as unknown as HTMLElement;
    return { el, properties };
};

const setup = () => {
    const registry = new CardRegistry();
    const cards = { hack: element(0), plain: element(150), soon: element(300) };
    for (const name of Object.keys(cards) as CardName[]) registry.add(name, cards[name].el);
    const departure = new Departure({ settings: new Settings({ matches: () => false }) });
    const check = new GpuCheck();
    const goes = { plain: vi.fn(), hack: vi.fn() };
    const choice = new Choice({ departure, check, registry, goes });
    return { choice, departure, check, goes, cards };
};

describe('choosing a card', () => {
    beforeEach(() => vi.useFakeTimers());
    afterEach(() => vi.useRealTimers());

    it('is never anything to do for the card that is not built', () => {
        const { choice, departure } = setup();
        expect(choice.choose('soon')).toBe('soon');
        expect(get(departure).leaving).toBe(false);
    });

    it('keeps the 3D version waiting for the machine check, and the résumé never', () => {
        const { choice, departure, goes } = setup();
        expect(choice.choose('hack')).toBe('loading');
        expect(get(departure).leaving).toBe(false);
        expect(choice.choose('plain')).toBe('going');
        expect(get(departure).chosen).toBe('plain');
        vi.advanceTimersByTime(LEAVE_MS);
        expect(goes.plain).toHaveBeenCalledTimes(1);
        expect(goes.hack).not.toHaveBeenCalled();
    });

    it('lets the 3D version go once the check has answered', async () => {
        const { choice, check, departure, goes } = setup();
        check.set({ level: 'ok', text: 'WebGPU ready.' });
        expect(choice.choose('hack')).toBe('going');
        expect(get(departure).chosen).toBe('hack');
        vi.advanceTimersByTime(LEAVE_MS);
        expect(goes.hack).toHaveBeenCalledTimes(1);
    });

    it('runs the same sequence whichever card it is: a wave from it, the others wiped', async () => {
        for (const name of ['plain', 'hack'] as const) {
            const { choice, check, departure, cards } = setup();
            check.set({ level: 'ok', text: 'WebGPU ready.' });
            choice.choose(name);
            const { plan } = get(departure);
            expect(plan?.wave.box).toEqual(box(name === 'plain' ? 150 : 0));
            const others = (['hack', 'plain', 'soon'] as const).filter((n) => n !== name);
            expect([...plan!.wipes.keys()].sort()).toEqual([...others].sort());
            // every other card was told how to be wiped; the chosen one was not
            for (const other of others) expect(cards[other].properties.has('--wave')).toBe(true);
            expect(cards[name].properties.size).toBe(0);
        }
    });

    it('does nothing a second time while it is leaving', () => {
        const { choice, goes } = setup();
        choice.choose('plain');
        choice.choose('plain');
        vi.advanceTimersByTime(LEAVE_MS);
        expect(goes.plain).toHaveBeenCalledTimes(1);
    });
});

describe('the cards on the page', () => {
    it('knows where each is while it stands there, and not after it has gone', () => {
        const registry = new CardRegistry();
        const hack = element(0);
        const remove = registry.add('hack', hack.el);
        expect(registry.boxes().get('hack')).toEqual(box(0));
        remove();
        expect(registry.boxes().size).toBe(0);
    });
});
