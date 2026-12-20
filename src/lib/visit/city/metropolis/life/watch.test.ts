import { describe, expect, it, vi } from 'vitest';
import type { WatcherSnapshot } from '#lib/kit/watcher';
import type { Live } from '#lib/sims/system';
import { CityView } from './cityrig';
import { BUILDINGS, placeOf } from '#lib/visit/city/metropolis/nav/plan';
import { EyeWatch, TowerHost } from './watch';

const snap = (over: Partial<WatcherSnapshot> = {}): WatcherSnapshot => ({
    phase: 'dormant',
    kind: undefined,
    appearance: 0,
    integrity: 100,
    encounter: undefined,
    traced: false,
    ghost: false,
    ...over
});

const make = (down: (id: string) => boolean = () => false, slow: (id: string) => boolean = () => false) => {
    const skin = { setMenace: vi.fn() };
    const view = new CityView();
    const engine = { isUp: (id: string) => !down(id), isSlow: slow } as unknown as Live;
    const watch = new EyeWatch({ engine, view, menaced: [skin as never] });
    return { watch, skin, view };
};

describe('EyeWatch', () => {
    it('starts with the lid shut and the eye still', () => {
        expect(make().watch.eye).toEqual({ lid: 1, stare: 0 });
    });

    it('keeps the lid shut while the Watcher is dormant, and bristles nothing', () => {
        const { watch, skin } = make();
        watch.watch(snap(), 1);

        expect(watch.eye).toEqual({ lid: 1, stare: 0 });
        expect(watch.watched).toBe(0);
        expect(skin.setMenace).toHaveBeenCalledWith(0);
    });

    it('opens the lid and stares as the hunt closes in, following with a lag', () => {
        const { watch, skin } = make();
        watch.watch(snap({ phase: 'searching' }), 0.1);
        const early = watch.eye.lid;
        watch.watch(snap({ phase: 'searching' }), 10);

        expect(watch.watched).toBe(0.5);
        expect(skin.setMenace).toHaveBeenLastCalledWith(0.5);
        expect(early).toBeGreaterThan(watch.eye.lid);
        expect(watch.eye.lid).toBeCloseTo(0.85, 1);
    });

    it('never opens wider than a hunt wants, nor shuts it past what it wants', () => {
        const { watch } = make();
        watch.watch(snap({ traced: true, phase: 'locked' }), 100);

        expect(watch.watched).toBe(1);
        expect(watch.eye.stare).toBeCloseTo(1, 1);
    });

    it('holds the arrival’s own staging of the eye, and ignores none', () => {
        const { watch } = make();
        watch.hold({ lid: 0.3, stare: 0.7 });
        expect(watch.eye).toEqual({ lid: 0.3, stare: 0.7 });
        watch.hold(undefined);

        expect(watch.eye).toEqual({ lid: 0.3, stare: 0.7 });
    });

    it('opens again as you come home', () => {
        const { watch } = make();
        watch.reopen();

        expect(watch.eye).toEqual({ lid: 0, stare: 0 });
    });

    it('looks straight out when all is well', () => {
        expect(make().watch.gaze()).toEqual([0, 0.3]);
    });

    it('looks toward the ward in the most trouble, more for a machine down than slow', () => {
        const trouble = BUILDINGS.find((b) => b.ward !== 'harbour')!;
        const { watch, view } = make((id) => id === trouble.machine);
        view.nearWard = 'harbour';
        const away = placeOf(trouble.ward).centre[0] - placeOf('harbour').centre[0];
        const [x, y] = watch.gaze();

        expect(Math.sign(x)).toBe(Math.sign(away));
        expect(Math.abs(x)).toBeLessThanOrEqual(0.9);
        expect(y).toBe(0.3);
        const slowOnly = make(
            () => false,
            (id) => id === trouble.machine
        );
        expect(Math.abs(slowOnly.watch.gaze()[0])).toBeLessThanOrEqual(Math.abs(x));
    });
});

describe('TowerHost', () => {
    it('stands the eye on the tower, looking where the city’s eye says', () => {
        const watch = { gaze: () => [0.4, 0.3] as [number, number] } as unknown as EyeWatch;
        const host = new TowerHost({ watch });

        expect(host.drawn).toBe(true);
        expect(host.placement.size).toBeGreaterThan(0);
        expect(host.screen).toEqual([0.4, 0.3]);
    });
});
