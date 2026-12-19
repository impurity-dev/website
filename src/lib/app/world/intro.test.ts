import { describe, expect, it, vi } from 'vitest';
import type { Realm } from '#lib/engine/scene/realm';
import { INTRO } from '#lib/visit/city/metropolis/world';
import { Intro } from './intro';

const make = (current: 'hub' | 'other' = 'hub') => {
    const hub = { id: 'hub', fov: 1.1, strike: vi.fn(), cinematic: vi.fn(), update: vi.fn(), rig: vi.fn(() => ({ position: [0, 0, 0], target: [0, 0, 1] })) };
    const other = { id: 'about' } as unknown as Realm;
    const camera = { setFov: vi.fn(), setPose: vi.fn(), resetOrbit: vi.fn() };
    const unqueue = vi.fn();
    const host = {
        hub: () => hub as never,
        camera: () => camera as never,
        current: () => (current === 'hub' ? (hub as unknown as Realm) : other),
        warp: () => ({ unqueue }) as never,
        viewModel: () => ({ reset: vi.fn() }) as never,
        huntRig: () => ({ update: vi.fn() }) as never,
        show: vi.fn(),
        view: vi.fn(() => ({ pose: { position: [0, 0, 0], target: [0, 0, 1] }, fov: 1, aspect: 1 })),
        rest: vi.fn(),
        homeRig: vi.fn(),
        cinema: vi.fn(),
        onCover: vi.fn(),
        onIntro: vi.fn(),
        events: { emit: vi.fn() }
    };
    return { intro: new Intro({ host: host as never }), host, hub, camera, unqueue };
};
/** Frames of the arrival, up to the first that ends it (`onEnd` is told). */
const run = (intro: Intro, seconds: number, ended: { mock: { calls: unknown[] } }, step = 0.1) => {
    for (let t = 0; t < seconds && !ended.mock.calls.length; t += step) intro.advance(step);
};

describe('Intro', () => {
    it('begins at once, taking the camera and clearing the covers, with the veil on', () => {
        const { intro, host, camera, unqueue } = make();
        intro.play();

        expect(intro.playing).toBe(true);
        expect(host.cinema).toHaveBeenCalled();
        expect(unqueue).toHaveBeenCalled();
        expect(host.onCover).toHaveBeenCalledWith(0, [0, 0, 0]);
        expect(camera.setPose).toHaveBeenCalled();
        expect(host.onIntro).toHaveBeenCalledWith(expect.objectContaining({ veil: expect.any(Number) }));
    });

    it('shows the city first when it begins somewhere else, and says it has arrived there', () => {
        const { intro, host, hub } = make('other');
        intro.play();

        expect(host.show).toHaveBeenCalledWith(hub);
        expect(host.events.emit).toHaveBeenCalledWith('world.arrived', { to: 'hub' });
    });

    it('does nothing without a city, a camera or somewhere to be', () => {
        const none = new Intro({ host: { hub: () => undefined, camera: () => undefined, current: () => undefined, warp: () => undefined } as never });
        none.play();

        expect(none.playing).toBe(false);
    });

    it('strikes the sky at the moments the shot calls for, and not at all in the reduced version', () => {
        const full = make();
        const onEnd = vi.fn();
        full.intro.play({ onEnd });
        run(full.intro, INTRO.duration + 1, onEnd);
        const reduced = make();
        const onReducedEnd = vi.fn();
        reduced.intro.play({ reduced: true, onEnd: onReducedEnd });
        run(reduced.intro, INTRO.duration + 1, onReducedEnd);

        expect(full.hub.strike.mock.calls.length).toBe(INTRO.strikes.length);
        expect(reduced.hub.strike).not.toHaveBeenCalled();
    });

    it('plays to its end, hands the camera back, and tells whoever asked', () => {
        const onEnd = vi.fn();
        const { intro, host, camera, hub } = make();
        intro.play({ onEnd });
        run(intro, INTRO.duration + 1, onEnd);

        expect(intro.playing).toBe(true);
        expect(onEnd).toHaveBeenCalledOnce();
        expect(host.rest).toHaveBeenCalled();
        expect(camera.resetOrbit).toHaveBeenCalled();
        expect(host.onIntro).toHaveBeenLastCalledWith(undefined);
        expect(hub.cinematic).toHaveBeenLastCalledWith();
    });

    it('is cut short by a skip, which ends it where it is', () => {
        const onEnd = vi.fn();
        const { intro } = make();
        intro.play({ onEnd });
        intro.skip();

        expect(onEnd).toHaveBeenCalledOnce();
    });

    it('lets go of the camera when cleared, cancels the staging, and a skip with nothing playing does nothing', () => {
        const { intro, host, hub } = make();
        intro.skip();
        intro.cancel();
        expect(host.onIntro).not.toHaveBeenCalled();
        intro.play();
        intro.cancel();
        expect(hub.cinematic).toHaveBeenLastCalledWith();
        expect(host.onIntro).toHaveBeenLastCalledWith(undefined);
        intro.clear();

        expect(intro.playing).toBe(false);
    });

    it('never takes a long stall in a single step', () => {
        const { intro, camera } = make();
        intro.play();
        const before = camera.setPose.mock.calls.length;
        intro.advance(50);

        expect(camera.setPose.mock.calls.length).toBe(before + 1);
        expect(intro.playing).toBe(true);
    });
});
