import { describe, expect, it, vi } from 'vitest';
import type { Pose } from '#lib/engine/cameras/director';
import type { Realm } from '#lib/engine/scene/realm';
import { durationOf, TIMING, WARP_IN } from '#lib/engine/scene/transition';
import { Settings } from '#lib/core/runtime/settings';
import { Warp } from './arrival-warp';

const updates: [number, { amount?: number }][] = [];
vi.mock('#lib/engine/scene/wormhole', async (original) => ({
    ...(await original<object>()),
    Wormhole: class {
        update = vi.fn((dt: number, state: { amount?: number }) => void updates.push([dt, state]));
        dispose = vi.fn();
    }
}));

const pose = (x = 0): Pose => ({ position: [x, 0, -10], target: [x, 0, 0] });
const realm = (id: string, extra: Partial<Realm> = {}) =>
    ({
        id,
        theme: { accent: [1, 0, 0], fogColor: [0, 0, 0], fogDensity: 0.01, clearColor: [0, 0, 0] },
        rig: vi.fn(() => pose(1)),
        entry: vi.fn(() => pose(100)),
        exit: vi.fn(() => pose(-100)),
        setActive: vi.fn(),
        dry: vi.fn(),
        build: vi.fn(),
        chaos: undefined,
        ...extra
    }) as unknown as Realm;

const make = (settings = new Settings({ matches: () => false })) => {
    const hub = realm('hub');
    const about = realm('about');
    const camera = { ready: true, head: () => pose(), setPose: vi.fn(), setFov: vi.fn() };
    const world = { current: hub as Realm | undefined, hub, standing: vi.fn((): Pose | undefined => undefined) };
    const host = { show: vi.fn(), hidden: vi.fn(), cover: vi.fn(), settings };
    const events = { emit: vi.fn() };
    const warp = new Warp({ scene: {} as never, shaders: {} as never, world: world as never, camera: camera as never, host, events: events as never });
    return { warp, world, host, events, camera, hub, about };
};
/** Frames of a trip until it lands (`land` is told), and what it hands back. */
/** Whether the trip has landed: the arrival was said. */
const landed = (events: { emit: ReturnType<typeof vi.fn> }) => events.emit.mock.calls.filter((c) => c[0] === 'world.arrived');
const fly = (warp: Warp, events: { emit: ReturnType<typeof vi.fn> }, intercepted = false) => {
    let next: string | undefined;
    for (let i = 0; i < 1000 && !landed(events).length; i++) next = warp.advance(0.05, intercepted);
    return next;
};

describe('Warp trips between realms', () => {
    it('sets off to another realm, saying so, with the realm’s colour and how long it takes', () => {
        const { warp, events, about } = make();
        warp.go(about);

        expect(warp.trip?.to).toBe(about);
        expect(events.emit).toHaveBeenCalledWith('world.travelling', expect.objectContaining({ to: 'about', duration: durationOf(TIMING) }));
    });

    it('goes nowhere to where it already is, or without a camera or a place to leave', () => {
        const { warp, world, hub } = make();
        warp.go(hub);
        expect(warp.trip).toBeUndefined();
        world.current = undefined;
        warp.go(realm('about'));

        expect(warp.trip).toBeUndefined();
    });

    it('flies it, shows the new realm part way, and lands, announcing the arrival', () => {
        const { warp, host, events, about, camera } = make();
        warp.go(about);
        fly(warp, events);

        expect(host.show).toHaveBeenCalledWith(about);
        expect(landed(events)).toHaveLength(1);
        expect(host.cover).toHaveBeenLastCalledWith(0, expect.anything());
        expect(events.emit).toHaveBeenCalledWith('world.arrived', { to: 'about' });
        expect(camera.setPose).toHaveBeenCalled();
    });

    it('queues another trip asked for during one, and hands it back once the first has landed', () => {
        const { warp, world, about, events } = make();
        warp.go(about);
        warp.go(realm('skills'));
        world.current = about;

        expect(fly(warp, events)).toBe('skills');
    });

    it('does not hand back what is queued if it is where it landed', () => {
        const { warp, world, about, events } = make();
        warp.go(about);
        warp.go(about);
        world.current = about;

        expect(fly(warp, events)).toBeUndefined();
    });

    it('forgets a queued trip when asked, and ends the trip where it is', () => {
        const { warp, about } = make();
        warp.go(about);
        warp.go(realm('skills'));
        warp.unqueue();
        warp.end();

        expect(warp.trip).toBeUndefined();
    });

    it('comes out beside the visitor in the city when they stand somewhere of the opening', () => {
        const { warp, world, hub, about } = make();
        world.current = about;
        world.standing.mockReturnValue(pose(7));
        warp.go(hub);

        expect(warp.trip?.plan.rest).toEqual(pose(7));
    });

    it('walks through a door between realms that can come undone, unless motion is reduced', () => {
        const chaos = vi.fn();
        const make2 = (reduced: boolean) => {
            const parts = make(new Settings({ matches: () => reduced }));
            parts.hub.chaos = chaos;
            parts.about.chaos = chaos;
            return parts;
        };
        const door = make2(false);
        door.warp.go(door.about);
        expect(door.warp.trip?.plan.portal).toBe(true);
        door.warp.skip();
        fly(door.warp, door.events);
        expect(chaos).toHaveBeenCalled();
        const plain = make2(true);
        plain.warp.go(plain.about);

        expect(plain.warp.trip?.plan.portal).toBe(false);
        plain.warp.skip();
        expect(plain.warp.trip!.elapsed).toBe(0);
    });

    it('aborts a trip, leaving no tunnel on screen', () => {
        const { warp, about } = make();
        warp.go(about);
        updates.length = 0;
        warp.abort(pose());

        expect(warp.trip).toBeUndefined();
        expect(updates.at(-1)![1].amount).toBe(0);
    });

    it('slows to wait when the Watcher has stopped it before the swap', () => {
        const slow = make();
        slow.warp.go(slow.about);
        for (let i = 0; i < 20; i++) slow.warp.advance(0.05, true);
        const free = make();
        free.warp.go(free.about);
        for (let i = 0; i < 20; i++) free.warp.advance(0.05, false);

        expect(slow.warp.trip!.elapsed).toBeLessThan(free.warp.trip!.elapsed);
    });
});

describe('Warp, the way into the world', () => {
    it('shows only the tunnel, with the realm held unmade at its end, until the light fills the view', () => {
        const { warp, host, about } = make();
        warp.warpIn(about);

        expect(warp.emerging).toBe(true);
        expect(host.hidden).toHaveBeenCalled();
        const first = warp.emerge(0.05, pose(), 1)!;
        expect(first.arrived).toBe(false);
        expect(about.build).toHaveBeenCalled();
        expect(first.fov).not.toBe(1);
    });

    it('arrives once, shows the realm, and gives the lens back when done', () => {
        const { warp, about } = make();
        warp.warpIn(about);
        let arrivals = 0;
        let last: ReturnType<Warp['emerge']>;
        for (let t = 0; t <= WARP_IN.total + 1; t += 0.05) {
            last = warp.emerge(0.05, pose(), 1.2);
            if (last?.arrived) arrivals++;
        }

        expect(arrivals).toBe(1);
        expect(last).toBeUndefined();
        expect(warp.emerging).toBe(false);
        expect(about.dry).toHaveBeenLastCalledWith(false);
    });

    it('does nothing when not on the way in, and takes only one way in at a time', () => {
        const { warp, host, about } = make();

        expect(warp.emerge(0.05, pose(), 1)).toBeUndefined();
        warp.warpIn(about);
        warp.warpIn(realm('skills'));
        expect(host.hidden).toHaveBeenCalledTimes(1);
    });

    it('is given up by asking to go somewhere: the world is simply there', () => {
        const { warp, about, hub } = make();
        const skills = realm('skills');
        warp.warpIn(about);
        warp.go(skills);

        expect(warp.emerging).toBe(false);
        expect(about.build).toHaveBeenCalledWith(undefined, [0, 0, 0]);
        expect(hub).toBeDefined();
    });
});
