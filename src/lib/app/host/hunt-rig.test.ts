import { describe, expect, it, vi } from 'vitest';
import type { Realm } from '#lib/engine/scene/realm';
import type { WatcherSnapshot } from '#lib/kit/watcher';
import { exposure } from '#lib/visit/city/metropolis/index';
import { HuntRig } from './hunt-rig';

const view = { pose: { position: [0, 0, 0], target: [0, 0, 1] }, fov: 1, aspect: 1 } as never;

const make = () => {
    const eye = { update: vi.fn<(delta: number, options: object) => unknown>(() => undefined), hide: vi.fn(), dispose: vi.fn() };
    const beam = { set: vi.fn(), dispose: vi.fn() };
    const flock = { update: vi.fn<(delta: number, options: { dive?: number }) => unknown[]>(() => []), hide: vi.fn(), relocate: vi.fn(), nearness: 0, dispose: vi.fn() };
    const onNear = vi.fn();
    const rig = new HuntRig({ eye: eye as never, beam: beam as never, drones: flock as never, onNear });
    return { rig, eye, beam, flock, onNear };
};
const realm = (extra: Partial<Realm> = {}) => ({ rig: vi.fn(() => ({ position: [0, 0, 0], target: [0, 0, 1] })), light: vi.fn(), ...extra }) as unknown as Realm;
const snapshot = (over: Partial<WatcherSnapshot> = {}): WatcherSnapshot => ({
    phase: 'searching',
    kind: undefined,
    appearance: 0,
    integrity: 100,
    encounter: undefined,
    traced: false,
    ghost: false,
    ...over
});

describe('HuntRig', () => {
    it('lets the eye search a realm, lights what it looks at, and lets the drones patrol', () => {
        const { rig, eye, beam, flock } = make();
        eye.update.mockReturnValue({ tip: [1, 2, 3], radius: 4, power: 0.5, apex: [0, 9, 0] });
        const r = realm();
        rig.update(0.1, { realm: r, hub: false, snapshot: snapshot(), view });

        expect(beam.set).toHaveBeenCalledWith(expect.objectContaining({ radius: 4 }), 0.1);
        expect(r.light).toHaveBeenCalledWith([expect.objectContaining({ at: [1, 2, 3] })]);
        expect(flock.update).toHaveBeenCalled();
    });

    it('keeps no eye perched on the screen in the chase, but a tower’s eye still hangs in the world', () => {
        const { rig, eye, flock } = make();
        rig.update(0.1, { realm: realm(), hub: true, snapshot: snapshot(), view, chase: true });
        expect(eye.hide).toHaveBeenCalled();
        expect(eye.update).not.toHaveBeenCalled();
        expect(flock.update).toHaveBeenCalled();

        rig.update(0.1, { realm: realm({ hostEye: { placement: { centre: [0, 0, 0] } } as never }), hub: true, snapshot: snapshot(), view, chase: true });
        expect(eye.update).toHaveBeenCalledTimes(1);
    });

    it('lights nothing with no beam, and a drone’s dive puts out the eye’s beam', () => {
        const { rig, eye, beam, flock } = make();
        eye.update.mockReturnValue({ tip: [1, 2, 3], radius: 4, power: 0.5, apex: [0, 9, 0] });
        const r = realm();
        rig.update(0.1, { realm: r, hub: false, snapshot: snapshot({ encounter: { source: 'drone', limit: 10, remaining: 4 } as never }), view });

        expect(beam.set).toHaveBeenLastCalledWith(undefined, 0.1);
        expect(flock.update.mock.calls[0][1]).toMatchObject({ dive: 0.6 });
        eye.update.mockReturnValue(undefined);
        rig.update(0.1, { realm: r, hub: false, snapshot: snapshot(), view });
        expect(r.light).toHaveBeenLastCalledWith([{ at: [0, 0, 0], radius: 0, colour: [0, 0, 0] }]);
    });

    it('measures how far into a dive it is by the time left, and holds a fixed depth when there is no limit', () => {
        const { rig, flock } = make();
        rig.update(0.1, { realm: realm(), hub: false, snapshot: snapshot({ encounter: { source: 'drone', limit: 10, remaining: 1 } as never }), view });
        expect(flock.update.mock.calls[0][1].dive).toBeCloseTo(0.9);
        rig.update(0.1, { realm: realm(), hub: false, snapshot: snapshot({ encounter: { source: 'drone', limit: Infinity, remaining: 4 } as never }), view });

        expect(flock.update.mock.calls[1][1]).toMatchObject({ dive: 0.6 });
    });

    it('lights a watched stretch of the city with the eye’s beam on it', () => {
        const { rig, beam } = make();
        const at: [number, number, number] = [10, 0, 10];
        Object.assign(exposure, { at, radius: 18, sight: 'sweeping', since: 0.2 });
        const r = realm({ hostEye: { placement: { centre: [0, 50, 0] } } as never });
        rig.update(0.1, { realm: r, hub: true, snapshot: snapshot(), view });
        Object.assign(exposure, { at: undefined, sight: 'clear' });

        expect(beam.set).toHaveBeenCalledWith(expect.objectContaining({ apex: [0, 50, 0] }), 0.1);
    });

    it('does nothing at all once quieted, and rests the eye and drones when asked to rest', () => {
        const { rig, eye, beam, flock } = make();
        rig.quiet(true);
        expect(eye.hide).toHaveBeenCalled();
        expect(flock.hide).toHaveBeenCalled();
        eye.update.mockClear();
        rig.update(0.1, { realm: realm(), hub: false, snapshot: snapshot(), view });
        rig.rest(0.1, view);
        expect(eye.update).not.toHaveBeenCalled();
        rig.quiet(false);
        rig.rest(0.1, view);
        expect(eye.update).toHaveBeenCalledWith(0.1, { snapshot: undefined, view });
        expect(beam.set).toHaveBeenLastCalledWith(undefined, 0.1);
    });

    it('puts the drones away and starts them afresh', () => {
        const { rig, flock } = make();
        rig.hide();
        rig.relocate();

        expect(flock.hide).toHaveBeenCalled();
        expect(flock.relocate).toHaveBeenCalled();
    });

    it('tells how near the drones are only when it changes, in tenths', () => {
        const { rig, flock, onNear } = make();
        flock.nearness = 0.34;
        rig.hide();
        rig.hide();
        flock.nearness = 0.9;
        rig.hide();

        expect(onNear.mock.calls).toEqual([[3], [9]]);
    });
});
