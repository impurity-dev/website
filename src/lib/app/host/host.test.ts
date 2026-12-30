import { WorldParts } from './host-parts';
import { fakeVoxels } from '#lib/_test/voxels';
import { GameLoop } from '#lib/core/machine/game-loop';
import { createAvatar } from '#lib/visit/city/metropolis/index';
import { Live } from '#lib/sims/system';
import { DroneFleet, Outages } from '#lib/kit/watcher';
import { WARP_IN } from '#lib/engine/scene/transition';
import { BUILD_SECONDS } from '#lib/engine/effects/build';
import { beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { createFakeScene } from '#lib/_test/lite-mock';
import { HUB_ID } from '#lib/content/locations';
import { EventBus } from '#lib/core/messaging/bus';
import { MessageLog, UNKNOWN_SENDER } from '#lib/core/messaging/message-log';
import type { Events } from '#lib/app/stage/messages';
import type { Pose } from '#lib/engine/cameras/director';
import { ShaderLibrary } from '#lib/engine/shaders/library';
import type { WatcherSnapshot } from '#lib/kit/watcher/watcher';
import { INTRO, introSnapshot } from '#lib/visit/city/metropolis/life/intro';
import { durationOf, PORTAL_TIMING, TRIP, SWAP_AT, TRANSITION_DURATION } from '#lib/engine/scene/transition';
import { CameraRig } from '#lib/player/camera/camera-rig';
import { Player, PlayerParts } from '#lib/player/world';
import { EYES, FEET, SHORE_LENGTH } from '#lib/visit/later/shore';
import { Settings } from '#lib/core/runtime/settings';
import { WRECK_WAY } from '#lib/visit/street';
import { WorldHost, SYSTEMS, type CoverListener, type IntroListener } from './host';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));
vi.mock('#lib/core/runtime/logging');

const { realms, fakeRealm } = vi.hoisted(() => {
    const realms = new Map<string, Record<string, ReturnType<typeof vi.fn> | string | object>>();
    const fakeRealm = (id: string) => {
        const pose = (x: number) => ({ position: [x, 0, -10], target: [x, 0, 0] });
        const realm = {
            id,
            theme: {
                accent: [1, 0, 0],
                fogColor: [0, 0, 0],
                fogDensity: 0.01,
                clearColor: [0, 0, 0]
            },
            rig: vi.fn(() => pose(id.length)),
            entry: vi.fn(() => pose(100)),
            exit: vi.fn(() => pose(-100)),
            setActive: vi.fn(),
            cinematic: vi.fn(),
            aim: vi.fn(),
            pick: vi.fn(),
            strike: vi.fn(),
            update: vi.fn(),
            dispose: vi.fn()
        };
        // the city can be looked about, watched and read; the places are plainer
        if (id === 'hub')
            Object.assign(realm, {
                markers: vi.fn(() => []),
                sights: vi.fn(() => []),
                regard: vi.fn(),
                watch: vi.fn(),
                seenFrom: vi.fn(),
                fit: vi.fn(),
                pick: vi.fn(),
                aim: vi.fn()
            });
        realms.set(id, realm);
        return realm;
    };
    return { realms, fakeRealm };
});

/** What the world's sets are made of: nothing the fakes read. */
const ASSETS = {
    cubes: { street: { matrices: new Float32Array(), count: 0 }, approach: { matrices: new Float32Array(), count: 0 } },
    scenery: { wild: { matrices: new Float32Array(), count: 0 }, colossi: { matrices: new Float32Array(), count: 0 }, links: [] },
    stone: { matrices: new Float32Array(), count: 0 }
};

/** The app, answering what the world asks for with those. */
const APP = {
    dispatch: () => true,
    ask: (command: string) => Promise.resolve({ 'load.cubes': ASSETS.cubes, 'load.scenery': ASSETS.scenery, 'load.stone': ASSETS.stone }[command])
} as never;

vi.mock('#lib/visit/city/metropolis/metropolis', () => ({
    CityRealm: { create: vi.fn(async () => fakeRealm('hub')), assemble: vi.fn(() => fakeRealm('hub')) }
}));
vi.mock('#lib/visit/city/places/layouts/about', () => ({ createAboutRealm: () => fakeRealm('about') }));
vi.mock('#lib/visit/city/places/layouts/archive', () => ({
    createExperienceRealm: () => fakeRealm('experience')
}));
vi.mock('#lib/visit/city/places/layouts/projects', () => ({
    createProjectsRealm: () => fakeRealm('projects')
}));
vi.mock('#lib/visit/city/places/layouts/skills', () => ({ createSkillsRealm: () => fakeRealm('skills') }));
vi.mock('#lib/visit/later/safehouse', () => ({
    createSafehouseRealm: () => fakeRealm('safehouse')
}));
vi.mock('#lib/visit/city/places/layouts/contact', () => ({
    createContactRealm: () => fakeRealm('contact')
}));
vi.mock('#lib/engine/scene/renderer', () => ({
    Renderer: vi.fn(
        class {
            onRegistered = vi.fn();
            setCalm = vi.fn();
            setSky = vi.fn();
            dispose = vi.fn();
        }
    )
}));
vi.mock('#lib/player/camera/camera-rig', () => ({
    CameraRig: vi.fn(
        class {
            current: Pose = { position: [0, 0, 0], target: [0, 0, 1] };
            attach = vi.fn();
            update = vi.fn();
            dispose = vi.fn();
            fov = 1.1;
            dragging = false;
            lookedAway = false;
            head = () => this.current;
            faceAhead = vi.fn(() => (this.lookedAway = false));
            turn = vi.fn(() => (this.lookedAway = true));
            setFov = vi.fn();
            setRoll = vi.fn();
            resetOrbit = vi.fn();
            setPose = vi.fn((pose: Pose) => (this.current = pose));
            pose = () => this.current;
        }
    )
}));

/** The arms are tested on their own (`player/body`): building them is most of what a host costs. */
const partsWithoutArms = () =>
    Object.assign(new WorldParts(), {
        player: (props: ConstructorParameters<typeof Player>[0]) =>
            new Player({
                ...props,
                parts: Object.assign(new PlayerParts(), {
                    viewModel: () =>
                        new Proxy(
                            {},
                            {
                                get: (_, key) =>
                                    key === 'dispose' ? () => {} : key === 'update' ? () => undefined : key === 'state' ? 'off' : key === 'moving' ? 'still' : vi.fn()
                            }
                        ) as never
                })
            })
    });

const pointers = new Map<string, (event: object) => void>();
const canvas = {
    clientWidth: 1600,
    clientHeight: 900,
    style: { cursor: '' },
    addEventListener: (type: string, listener: (event: object) => void) => pointers.set(type, listener),
    removeEventListener: (type: string) => pointers.delete(type),
    getBoundingClientRect: () => ({ left: 0, top: 0, width: 1600, height: 900 })
} as unknown as HTMLCanvasElement;
const realm = (id: string) => realms.get(id) as unknown as Record<string, ReturnType<typeof vi.fn>>;

/** What a visit's scope would give the world: each test builds its own. */
const services = () => ({
    loop: new GameLoop(),
    avatar: createAvatar(),
    live: new Live(),
    services: new Outages({ count: 2, seconds: 20 }),
    fleet: new DroneFleet()
});

describe('WorldHost', () => {
    let host: WorldHost;
    let bus: EventBus<Events>;
    let log: MessageLog;
    let onCover: ReturnType<typeof vi.fn<CoverListener>>;
    let scene: ReturnType<typeof createFakeScene>;

    let onIntro: ReturnType<typeof vi.fn<IntroListener>>;
    let snapshot: WatcherSnapshot | undefined;

    beforeEach(async () => {
        snapshot = undefined;
        onIntro = vi.fn<IntroListener>();
        realms.clear();
        scene = createFakeScene();
        scene.fog = { mode: 2, density: 0.02, start: 0, end: 0, color: [0, 0, 0] };
        log = new MessageLog();
        bus = new EventBus<Events>({ log });
        onCover = vi.fn<CoverListener>();
        host = new WorldHost({
            scene,
            canvas,
            shaders: new ShaderLibrary(),
            voxels: fakeVoxels(),
            parts: partsWithoutArms(),
            app: APP,
            settings: new Settings({ matches: () => false }),
            events: bus.as('world'),
            onCover,
            onIntro,
            watcher: { snapshot: () => snapshot },
            ...services()
        });
        await host.onEnter();
    });

    // the world's code loads on the first entry and is shared: that cost is not a test's
    beforeAll(async () => {
        const warm = new WorldHost({
            scene: createFakeScene(),
            canvas,
            shaders: new ShaderLibrary(),
            voxels: fakeVoxels(),
            parts: partsWithoutArms(),
            app: APP,
            settings: new Settings({ matches: () => false }),
            events: new EventBus<Events>().as('test'),
            onCover: vi.fn<CoverListener>(),
            onIntro: vi.fn<IntroListener>(),
            watcher: { snapshot: () => undefined },
            ...services()
        });
        await warm.onEnter();
        await warm.onExit();
        realms.clear();
        pointers.clear();
    });

    /** Run the update loop for `seconds` in small steps. */
    const run = (seconds: number, step = 1 / 60) => {
        for (let t = 0; t < seconds; t += step) host.onUpdate(step);
    };

    const pointer = (type: string) =>
        pointers.get(type)!({
            clientX: 800,
            clientY: 450,
            pointerId: 1,
            button: 0,
            pointerType: 'mouse'
        });
    const click = () => {
        pointer('pointerdown');
        pointer('pointerup');
    };

    it('runs the frame as one ordered list of systems', () => {
        expect(host.systems()).toEqual([...SYSTEMS]);
        // each reads what the ones before it left: the pace is set before anything uses the step
        const at = (name: (typeof SYSTEMS)[number]) => SYSTEMS.indexOf(name);
        expect(at('camera')).toBeLessThan(at('pace'));
        expect(at('pace')).toBeLessThan(at('world'));
        expect(at('watch')).toBeLessThan(at('rig'));
        expect(at('world')).toBeLessThan(at('hunt'));
        expect(at('hunt')).toBeLessThan(at('arms'));
        expect(at('arms')).toBeLessThan(at('overlay'));
    });

    it('says everything as the part that sent it, none as unknown', () => {
        run(1);
        host.onUpdate(0.5);

        const senders = new Set(log.entries.map((one) => one.sender));
        expect(log.entries.length).toBeGreaterThan(0);
        expect(senders.has(UNKNOWN_SENDER)).toBe(false);
        expect(senders.has('world')).toBe(true);
    });

    it('takes a stalled frame as a short step', () => {
        realm('hub').update.mockClear();
        host.onUpdate(30);
        const [[step]] = realm('hub').update.mock.calls;
        expect(step as unknown as number).toBeLessThanOrEqual(0.1);
        expect(step as unknown as number).toBeGreaterThan(0);
    });

    it('opens the door being typed, and lets go when the typing stops', () => {
        host.aim({ to: 'skills', strength: 0.5 });
        run(0.1);
        expect(realm('hub').aim).toHaveBeenLastCalledWith({ to: 'skills', strength: 0.5 });
        host.aim({ to: undefined, strength: 0 });
        run(0.1);
        expect(realm('hub').aim).toHaveBeenLastCalledWith(undefined);
    });

    it('puts the door under the mouse ahead of the one being typed', () => {
        realm('hub').pick.mockReturnValue('about');
        host.aim({ to: 'skills', strength: 1 });
        pointer('pointermove');
        run(0.1);
        expect(realm('hub').aim).toHaveBeenLastCalledWith(expect.objectContaining({ to: 'about' }));
        expect(canvas.style.cursor).toBe('pointer');
    });

    it('asks the terminal to travel when a door is clicked', () => {
        const pick = vi.fn();
        bus.on('world.picked', pick);
        click();
        expect(pick).not.toHaveBeenCalled();
        realm('hub').pick.mockReturnValue('about');
        click();
        expect(pick).toHaveBeenCalledWith({ to: 'about' });
    });

    it('takes no clicks during a jump, away from the hub or during the arrival', () => {
        const pick = vi.fn();
        bus.on('world.picked', pick);
        realm('hub').pick.mockReturnValue('about');
        host.goTo({ from: HUB_ID, to: 'skills' });
        click();
        run(TRANSITION_DURATION + 0.1);
        click();
        host.goTo({ from: 'skills', to: HUB_ID });
        run(TRANSITION_DURATION + 0.1);
        host.playIntro();
        pointer('pointerdown');
        // the same tap skips the arrival before it is released
        host.skipIntro();
        pointer('pointerup');
        expect(pick).not.toHaveBeenCalled();
    });

    it('walks through a door between realms that can come undone: it unmakes the old, remakes the new', () => {
        const [hub, about] = [realm('hub'), realm('about')];
        Object.assign(hub, { chaos: vi.fn() });
        Object.assign(about, { chaos: vi.fn() });
        const arrived = vi.fn();
        bus.on('world.arrived', arrived);
        host.goTo({ from: HUB_ID, to: 'about' });
        run(TRIP.emptied - 0.1);
        expect(hub.setActive).not.toHaveBeenCalledWith(false);
        run(0.3);
        // the world is gone: the realm is put away, and the next is not yet shown
        expect(hub.setActive).toHaveBeenCalledWith(false);
        expect(about.setActive).not.toHaveBeenCalledWith(true);
        run(TRIP.cut - TRIP.emptied);
        expect(about.setActive).toHaveBeenCalledWith(true);
        run(0.2);
        // the trip is not over yet: a door takes its time
        expect(arrived).not.toHaveBeenCalled();
        run(durationOf(PORTAL_TIMING));
        expect(arrived).toHaveBeenCalledOnce();
        const amounts = (fn: ReturnType<typeof vi.fn>) => fn.mock.calls.map(([a]) => a as number);
        expect(Math.max(...amounts(hub.chaos))).toBeGreaterThan(0.9);
        // the old world is put away once it is gone, and the new one shown only when the light fills the view
        expect(hub.setActive).toHaveBeenCalledWith(false);
        expect(Math.max(...amounts(about.chaos))).toBeGreaterThan(0.9);
        // both are left whole
        expect(amounts(hub.chaos).at(-1)).toBe(0);
        expect(amounts(about.chaos).at(-1)).toBe(0);
    });

    it('can be cut short: a trip through a door goes to the end of the arrival, and an ordinary jump is left alone', () => {
        const [hub, about] = [realm('hub'), realm('about')];
        Object.assign(hub, { chaos: vi.fn() });
        Object.assign(about, { chaos: vi.fn() });
        const arrived = vi.fn();
        bus.on('world.arrived', arrived);
        host.goTo({ from: HUB_ID, to: 'about' });
        run(0.5);
        host.skipJump();
        run(0.6);
        expect(arrived).toHaveBeenCalledOnce();
        // a jump that is not through a door has nothing to skip
        delete (hub as { chaos?: unknown }).chaos;
        host.goTo({ from: 'about', to: HUB_ID });
        run(0.3);
        host.skipJump();
        run(0.3);
        expect(arrived).toHaveBeenCalledOnce();
        run(TRANSITION_DURATION);
        expect(arrived).toHaveBeenCalledTimes(2);
    });

    it('starts in the hub with every other realm hidden', () => {
        expect(host.location).toBe(HUB_ID);
        expect(realm('hub').setActive).toHaveBeenCalledWith(true);
        for (const id of ['about', 'experience', 'projects', 'skills', 'contact']) {
            expect(realm(id).setActive).toHaveBeenCalledWith(false);
        }
    });

    it('shows only the city until something stirs, and the rest of it from then on', () => {
        const quiet = vi.fn();
        Object.assign(realm('hub'), { quiet });
        for (const beat of ['ride', 'platform', 'roam', 'arcade', 'leave'] as const) {
            host.beat(beat);
            expect(quiet).toHaveBeenLastCalledWith(true);
        }
        for (const beat of ['stir', 'notice', undefined] as const) {
            host.beat(beat);
            expect(quiet).toHaveBeenLastCalledWith(false);
        }
    });

    it('has the metropolis stand until the safehouse, and the necropolis from it on', () => {
        const era = vi.fn();
        Object.assign(realm('hub'), { era });
        host.beat('ride');
        expect(era).toHaveBeenLastCalledWith('metropolis');
        host.beat('through');
        expect(era).toHaveBeenLastCalledWith('metropolis');
        host.beat('safe');
        expect(era).toHaveBeenLastCalledWith('necropolis');
        host.beat(undefined);
        expect(era).toHaveBeenLastCalledWith('necropolis');
    });

    it('only updates the active realm', () => {
        run(0.1);
        expect(realm('hub').update).toHaveBeenCalled();
        expect(realm('skills').update).not.toHaveBeenCalled();
    });

    it('jumps: announces, covers the screen, swaps realms behind the wall, then lands', () => {
        const travel = vi.fn();
        const arrived = vi.fn();
        bus.on('world.travelling', travel);
        bus.on('world.arrived', arrived);

        host.goTo({ from: HUB_ID, to: 'skills' });
        expect(travel).toHaveBeenCalledWith({ to: 'skills', duration: TRANSITION_DURATION });
        expect(realm('hub').exit).toHaveBeenCalledWith('skills', expect.anything());
        expect(realm('skills').entry).toHaveBeenCalledWith(HUB_ID);

        run(SWAP_AT * 0.5);
        expect(host.location).toBe(HUB_ID);

        run(SWAP_AT * 0.6);
        expect(host.location).toBe('skills');
        expect(realm('hub').setActive).toHaveBeenLastCalledWith(false);
        expect(realm('skills').setActive).toHaveBeenLastCalledWith(true);
        expect(Math.max(...onCover.mock.calls.map(([c]) => c as number))).toBe(1);
        expect(arrived).not.toHaveBeenCalled();

        run(TRANSITION_DURATION);
        expect(arrived).toHaveBeenCalledWith({ to: 'skills' });
        expect(onCover).toHaveBeenLastCalledWith(0, expect.anything());
    });

    it('re-skins the atmosphere when the realm swaps', () => {
        host.goTo({ from: HUB_ID, to: 'about' });
        run(TRANSITION_DURATION + 0.1);
        expect(scene.fog!.density).toBe(0.01);
    });

    it('queues a destination requested mid-jump and runs it after landing', () => {
        const arrived = vi.fn();
        bus.on('world.arrived', arrived);
        host.goTo({ from: HUB_ID, to: 'skills' });
        run(0.2);
        host.goTo({ from: 'skills', to: 'contact' });

        run(TRANSITION_DURATION * 2 + 0.2);

        expect(arrived.mock.calls.map(([e]) => e.to)).toEqual(['skills', 'contact']);
        expect(host.location).toBe('contact');
    });

    describe('the head', () => {
        /** The hub's eyes at the origin looking east, with something to its south. */
        const stand = () => {
            const hub = realm('hub');
            hub.rig.mockImplementation(() => ({ position: [0, 0, 0], target: [10, 0, 0] }));
            hub.locate = vi.fn((what: string) => (what === 'edge' ? [0, 0, 10] : undefined));
            hub.regard = vi.fn();
            hub.step = vi.fn(() => true);
            hub.sights = vi.fn(() => [{ key: '/about', at: [10, 0, 0], label: 'about', command: 'go about' }]);
            return hub;
        };
        type HeadLook = {
            pose: () => Pose;
            lookedAway: boolean;
            faceAhead: ReturnType<typeof vi.fn>;
            turn: ReturnType<typeof vi.fn>;
        };
        const instance = () => vi.mocked(CameraRig).mock.instances.at(-1) as never as HeadLook;

        it('comes round slowly to what is being typed, as far as the typing is sure', () => {
            const hub = stand();
            host.face({ what: 'edge', strength: 0.5 });
            run(0.1);
            const early = instance().pose().target[2];
            run(6);
            const late = instance().pose().target[2];
            expect(early).toBeGreaterThan(0);
            expect(early).toBeLessThan(late / 2);
            // half sure: half way round
            expect(Math.atan2(late, instance().pose().target[0])).toBeCloseTo(Math.PI / 4, 1);
            expect(hub.regard.mock.calls.at(-1)![0]).toBe('edge');
            host.face({ what: undefined, strength: 0 });
            run(8);
            expect(instance().pose().target[2]).toBeCloseTo(0, 0);
            expect(hub.regard.mock.calls.at(-1)).toEqual([undefined, 0]);
        });

        it('offers the command for what the viewer turns it onto, and takes it back', () => {
            const hub = stand();
            const offered: (string | undefined)[] = [];
            bus.on('world.regarded', ({ command }) => offered.push(command));
            run(0.1);
            expect(offered).toEqual([]);
            instance().lookedAway = true;
            run(0.1);
            expect(offered).toEqual(['go about']);
            expect(hub.regard.mock.calls.at(-1)![0]).toBe('/about');
            instance().lookedAway = false;
            run(0.1);
            expect(offered).toEqual(['go about', undefined]);
        });

        it('looks ahead again as soon as the feet set off', () => {
            const hub = stand();
            run(0.1);
            instance().faceAhead.mockClear();
            let x = 0;
            hub.rig.mockImplementation(() => ({
                position: [(x += 0.5), 0, 0],
                target: [x + 10, 0, 0]
            }));
            run(0.1);
            expect(instance().faceAhead).toHaveBeenCalled();
        });

        it('does with the head what was typed, and gets up when the feet set off', () => {
            stand().stature = 6 as never;
            run(0.1);
            host.gesture('crouch');
            run(1);
            expect(instance().pose().position[1]).toBeCloseTo(-0.42 * 6, 1);
            let x = 0;
            realm('hub').rig.mockImplementation(() => ({
                position: [(x += 0.5), 0, 0],
                target: [x + 10, 0, 0]
            }));
            run(1);
            expect(instance().pose().position[1]).toBeCloseTo(0, 1);
        });

        it('glances at something unasked for a while, but the prompt comes first', () => {
            const hub = stand();
            hub.locate.mockImplementation(((what: string) => (what === 'edge' ? [0, 0, 10] : what === 'back' ? [-10, 0, -1] : undefined)) as never);
            host.glance('edge', 3);
            run(2.5);
            expect(instance().pose().target[2]).toBeGreaterThan(4);
            host.face({ what: 'back', strength: 1 });
            run(0.4);
            expect(hub.regard.mock.calls.at(-1)![0]).toBe('back');
            host.face({ what: undefined, strength: 0 });
            host.glance('edge', 0.2);
            run(8);
            expect(instance().pose().target[2]).toBeCloseTo(0, 0);
        });

        it('walks the causeway into the harbour, on its ground, at a walker’s pace, and in time', () => {
            stand();
            host.setStation(1);
            run(1);
            host.setStation(undefined);
            const at = () => instance().pose().position;
            let before = [...at()];
            let fastest = 0;
            let steps = 0;
            bus.on('city.step', () => steps++);
            for (let i = 0; i < 60 * 9 && host.player.feet.stance.is('returning'); i++) {
                host.onUpdate(1 / 60);
                if (!host.player.feet.stance.is('returning')) break;
                // never lifted off the causeway: eyes at a walker's height over it, give or take a step
                expect(at()[1]).toBeGreaterThan(FEET + EYES - 0.01);
                expect(at()[1]).toBeLessThan(FEET + EYES + 0.5);
                fastest = Math.max(fastest, Math.hypot(...at().map((v, k) => v - before[k])) * 60);
                before = [...at()];
            }
            expect(host.player.feet.stance.state).toBe('home');
            expect(fastest).toBeLessThan(SHORE_LENGTH / 8 + 2);
            expect(steps).toBeGreaterThan(10);
        });

        it('builds the world round the feet, from nothing to whole, and then lets it be', () => {
            const hub = stand();
            hub.build = vi.fn();
            host.materialise();
            run(0.05);
            const [first, focus] = hub.build.mock.calls[0];
            expect(first).toBe(0);
            // round the feet, on the floor
            expect((focus as number[])[1]).toBe(0);
            run(BUILD_SECONDS + 1);
            const times = hub.build.mock.calls.map(([t]) => t as number | undefined);
            const going = times.filter((t): t is number => t !== undefined);
            going.slice(1).forEach((t, i) => expect(t).toBeGreaterThanOrEqual(going[i]));
            // whole at the end
            expect(times.at(-1)).toBeUndefined();
            const calls = hub.build.mock.calls.length;
            run(1);
            expect(hub.build.mock.calls).toHaveLength(calls);
        });

        it('comes in through the voxel tunnel, with the world running but unmade until its light', () => {
            const hub = stand();
            hub.build = vi.fn();
            hub.dry = vi.fn();
            const ran = vi.spyOn(hub, 'update');
            ran.mockClear();
            host.warpIn();
            run(WARP_IN.cut - 0.2);
            expect(new Set(hub.build.mock.calls.map(([t]) => t))).toEqual(new Set([0]));
            // the train it comes in on does not wait for the tunnel
            expect(ran).toHaveBeenCalled();
            // no rain in the tunnel
            expect(hub.dry).toHaveBeenLastCalledWith(true);
            run(BUILD_SECONDS + 1);
            expect(hub.dry).toHaveBeenLastCalledWith(false);
            expect(hub.build.mock.calls.at(-1)![0]).toBeUndefined();
        });

        it('turns and steps when told to', () => {
            const hub = stand();
            host.turn('around');
            expect(instance().turn).toHaveBeenCalledWith(Math.PI);
            expect(host.step('left')).toBe(true);
            expect(hub.step).toHaveBeenCalledWith('left');
        });
    });

    it('ignores unknown destinations and jumps to where you already are', () => {
        const travel = vi.fn();
        bus.on('world.travelling', travel);
        host.goTo({ from: HUB_ID, to: 'nowhere' });
        host.goTo({ from: HUB_ID, to: HUB_ID });
        expect(travel).not.toHaveBeenCalled();
    });

    it('slows a jump the Watcher intercepts until it is answered', () => {
        const phrase = 'go dark';
        snapshot = {
            ...introSnapshot('locked'),
            encounter: { source: 'trip', also: [], phrase, limit: 5, remaining: 5, lead: 0 }
        };
        host.goTo({ from: HUB_ID, to: 'skills' });
        run(4);
        expect(host.location).toBe(HUB_ID);

        snapshot = undefined;
        run(TRANSITION_DURATION);
        expect(host.location).toBe('skills');
    });

    it('plays the arrival, striking lightning, then releases the hub', () => {
        const onEnd = vi.fn();
        host.playIntro({ onEnd });
        run(INTRO.duration - 1);
        expect(onEnd).not.toHaveBeenCalled();
        expect(realm('hub').strike).toHaveBeenCalledTimes(INTRO.strikes.length);

        run(1.2);
        expect(onEnd).toHaveBeenCalledOnce();
        expect(realm('hub').cinematic).toHaveBeenLastCalledWith();
        expect(onIntro).toHaveBeenLastCalledWith(undefined);
    });

    it('can skip the arrival, and travelling skips it too', () => {
        const onEnd = vi.fn();
        host.playIntro({ onEnd });
        host.skipIntro();
        host.playIntro({ onEnd });
        host.goTo({ from: HUB_ID, to: 'skills' });
        expect(onEnd).toHaveBeenCalledTimes(2);
    });

    it('brings you home before replaying the arrival', () => {
        host.goTo({ from: HUB_ID, to: 'skills' });
        run(TRANSITION_DURATION + 0.1);
        host.playIntro();
        expect(host.location).toBe(HUB_ID);
    });

    it('keeps one thing in charge of the camera at a time', () => {
        const modes: string[] = [];
        host.player.camera.machine.onChange(({ to }) => modes.push(to));

        host.goTo({ from: HUB_ID, to: 'skills' });
        run(TRANSITION_DURATION + 0.1);
        host.goTo({ from: 'skills', to: HUB_ID });
        // the arrival cuts the flight home short
        host.playIntro();
        host.playIntro();
        host.skipIntro();

        expect(modes).toEqual(['jumping', 'resting', 'jumping', 'cinematic', 'resting']);
    });

    it('does not finish a flight that the arrival cut short', () => {
        const arrived = vi.fn();
        bus.on('world.arrived', arrived);
        host.goTo({ from: HUB_ID, to: 'skills' });

        host.playIntro();
        run(INTRO.duration + TRANSITION_DURATION);

        expect(host.location).toBe(HUB_ID);
        expect(arrived).not.toHaveBeenCalled();
    });

    describe('on the approach', () => {
        it('stands where it is asked, instead of following the hub’s own view', () => {
            host.setStation(0);
            expect(host.player.camera.machine.path()).toEqual(['camera:resting', 'stance:standing']);
            const poses = vi.mocked(CameraRig).mock.instances[0].setPose as ReturnType<typeof vi.fn>;
            poses.mockClear();

            run(0.5);

            // gliding takes hold of the camera outright; the hub's view would ease it in
            expect(poses.mock.calls.length).toBeGreaterThan(0);
            expect(poses.mock.calls.every(([, hold]) => hold === 0)).toBe(true);
        });

        it('comes home to the hub’s own view once let go, and not before', () => {
            host.setStation(1);
            run(0.2);

            host.setStation(undefined);
            expect(host.player.feet.stance.state).toBe('returning');
            realm('hub').rig.mockClear();
            run(0.2);
            expect(host.player.feet.stance.state).toBe('returning');

            run(8);
            expect(host.player.feet.stance.state).toBe('home');
            const poses = vi.mocked(CameraRig).mock.instances[0].setPose as ReturnType<typeof vi.fn>;
            poses.mockClear();
            run(2);
            expect(poses.mock.calls.at(-1)?.[1]).toBe(1);
        });

        it('takes no clicks on the gates while standing', () => {
            const pick = vi.fn();
            bus.on('world.picked', pick);
            realm('hub').pick.mockReturnValue('about');
            host.setStation(0);

            click();

            expect(pick).not.toHaveBeenCalled();
        });

        it('is not there during a flight, and is where it should be after', () => {
            host.setStation(2);
            host.goTo({ from: HUB_ID, to: 'skills' });
            expect(host.player.camera.machine.path()).toEqual(['camera:jumping']);

            run(TRANSITION_DURATION + 0.1);

            expect(host.player.camera.machine.path()).toEqual(['camera:resting', 'stance:standing']);
        });

        it('is asked once while away and stands there on getting back', () => {
            host.goTo({ from: HUB_ID, to: 'skills' });
            host.setStation(1);
            expect(host.player.camera.machine.path()).toEqual(['camera:jumping']);

            run(TRANSITION_DURATION + 0.1);

            expect(host.player.feet.stance.state).toBe('standing');
        });
    });

    it('tells every realm that can take it the beat, the quiet that follows it, and what is pinged, said and looked at', () => {
        const hub = Object.assign(realm('hub'), { beat: vi.fn(), quiet: vi.fn(), ping: vi.fn(), speak: vi.fn(), focus: vi.fn() });
        host.beat('ride');
        expect(hub.beat).toHaveBeenCalledWith('ride');
        expect(hub.quiet).toHaveBeenLastCalledWith(true);
        host.beat('chase1');
        expect(hub.quiet).toHaveBeenLastCalledWith(false);
        host.ping({ paths: ['/a'] });
        host.speak('vesper');

        expect(hub.ping).toHaveBeenCalledWith(['/a']);
        expect(hub.speak).toHaveBeenCalledWith('vesper');
    });

    it('turns a place’s focus to what the shell looks at, by the realm the path is in, and ignores one with none', () => {
        const about = Object.assign(realm('about'), { focus: vi.fn() });
        host.lookAt({ dir: '/home/tyler/about', file: 'x' });
        host.glanceWithin('thing', 'about');
        host.glanceWithin(undefined, 'about');
        host.glanceWithin('thing', 'nowhere');

        expect(about.focus).toHaveBeenCalledWith('/home/tyler/about', 'x');
        expect(about.focus).toHaveBeenCalledWith('', 'thing');
        expect(about.focus).toHaveBeenCalledWith('', '');
    });

    it('hands a moment, a threat and a deed to the realm it is in, and takes a step and a turn', () => {
        const hub = Object.assign(realm('hub'), { glimpsed: vi.fn(), threatened: vi.fn(), acted: vi.fn(), step: vi.fn(() => true) });
        host.glimpsed('x');
        host.threatened('wave');
        host.acted({ verb: 'dodge', thing: 'slab' } as never);

        expect(hub.glimpsed).toHaveBeenCalledWith('x');
        expect(hub.threatened).toHaveBeenCalledWith('wave');
        expect(hub.acted).toHaveBeenCalled();
        expect(host.step('forward')).toBe(true);
        expect(() => host.turn('left')).not.toThrow();
    });

    it('does something with the arms, and fires for a zap, a sweep spraying', () => {
        expect(() => host.armAct('wake')).not.toThrow();
        host.acted({ verb: 'zap', thing: 'husk', detail: 1 } as never);
        host.acted({ verb: 'zap', thing: 'husk', detail: 2 } as never);
        host.acted({ verb: 'glance', thing: 'pack' } as never);
        host.acted({ verb: 'strike', thing: 'grab' } as never);

        expect(host.husks).toBeTypeOf('function');
    });

    it('holds the mood, the pace and the husks for what is not built yet, and the pace never changes under reduced motion', () => {
        host.setMood('calm');
        host.paced(0.4);
        host.husks([]);
        host.offer(['awnings'], { awnings: ['watcher'] });
        host.offer(undefined);
        const calm = new WorldHost({
            scene: createFakeScene(),
            canvas,
            shaders: new ShaderLibrary(),
            voxels: fakeVoxels(),
            parts: partsWithoutArms(),
            app: APP,
            settings: new Settings({ matches: () => true }),
            events: new EventBus<Events>().as('test'),
            watcher: { snapshot: () => undefined },
            ...services()
        });

        expect(() => calm.paced(0.1)).not.toThrow();
        expect(calm.materialise()).toBeUndefined();
        expect(calm.warpIn()).toBeUndefined();
    });

    it('looks at a ward, sets a signal, and directs the head, through the city', () => {
        const hub = Object.assign(realm('hub'), { view: vi.fn(), signal: vi.fn() });
        host.cityView('edge');
        host.setSignal('harbour', 'edge');
        host.setSignal(undefined, undefined);
        host.direct(undefined);

        expect(hub.view).toHaveBeenCalledWith('edge');
        expect(hub.signal).toHaveBeenNthCalledWith(1, { from: 'harbour', to: 'edge' });
        expect(hub.signal).toHaveBeenNthCalledWith(2, undefined);
    });

    it('prints what the visor does on the system log: an alert with its bearing, a lock tried and lost, a shot’s parts', () => {
        const printed: { kind: string; text: string }[] = [];
        bus.on('terminal.printed', (line) => printed.push(line));
        host.alerted({ kind: 'warning' });
        host.tracked([0, 0, 10]);
        host.tracked([0, 0, 11]);
        host.tracked(undefined);
        host.shotted({ phase: 'holding', seconds: 0.5, slots: [], punch: false });
        host.shotted({ phase: 'holding', seconds: 0.5, slots: [], punch: true });

        expect(printed.every((line) => line.kind === 'system')).toBe(true);
        expect(printed.map((line) => line.text)).toEqual(['WARN · DANGER · ALL ROUND', 'TRK · ACQUIRING · LOCK UNSTABLE', 'TRK · LOCK LOST · ERR 0x3F', 'CHARGE FULL · READY']);
    });

    it('pauses the world behind the menu on the arm, and lets it go on when the arm is lowered', () => {
        const frames = (host as unknown as { frames: { paused: boolean } }).frames;
        host.wrist(true, true);
        expect(frames.paused).toBe(true);
        host.wrist(true, false);

        expect(frames.paused).toBe(false);
    });

    it('says what the hub is', () => {
        expect(host.inHub).toBe(true);
        expect(host.location).toBe(HUB_ID);
        expect(host.armed).toBe(true);
        expect(host.machines().length).toBeGreaterThan(2);
    });

    it('turns to what is typed, and lets go of it', () => {
        expect(() => host.face({ what: 'edge', strength: 1 })).not.toThrow();
        expect(() => host.face({ what: undefined, strength: 0 })).not.toThrow();
        host.aim({ to: 'about', strength: 0.5 });
        host.gesture('take');
        host.glance('edge', 1);

        expect(host.player.feet.stance).toBeDefined();
    });

    /** A street with only what the visor-facing calls of the host reach for. */
    const withStreet = () => {
        const street = {
            thrown: { moved: vi.fn(), at: vi.fn(() => ({ from: [10, 0, 0] as [number, number, number], at: [1, 1, 1] })) },
            parts: { pursuer: { phase: 'shut', glance: undefined as unknown, moved: vi.fn() }, crew: { points: undefined as unknown } },
            fightFx: { where: vi.fn(() => [0, 0, 20] as [number, number, number]) },
            husks: vi.fn(),
            train: { broke: undefined as number | undefined },
            landOn: vi.fn(),
            leaveCar: vi.fn(),
            board: vi.fn()
        };
        host.street = street as never;
        return street;
    };

    it('warns toward where a thing is thrown from, once told of it, and moves it each time', () => {
        const street = withStreet();
        const printed: string[] = [];
        bus.on('terminal.printed', (line) => printed.push(line.text));
        host.hurled({ way: undefined, id: 1, slot: 3, phase: 'flying', seconds: 1 } as never);
        expect(printed).toEqual([]);
        host.hurled({ way: undefined, id: 1, slot: 3, phase: 'telling', seconds: 5 } as never);
        expect(street.thrown.moved).toHaveBeenCalledTimes(2);
        expect(printed).toEqual([expect.stringMatching(/^WARN · DANGER · BRG \d{3}$/)]);
    });

    it('turns the head at the mouth’s look back once, and hands it the head’s own glance', () => {
        const street = withStreet();
        host.pursued({ phase: 'gaining' } as never);
        expect(street.parts.pursuer.moved).toHaveBeenCalledTimes(1);
        expect(street.parts.pursuer.glance).toBeTypeOf('function');
        host.pursued({ phase: 'lookback' } as never);
        street.parts.pursuer.phase = 'lookback';
        host.pursued({ phase: 'lookback' } as never);
        expect(street.parts.pursuer.moved).toHaveBeenCalledTimes(3);
    });

    it('warns of what is coming with an arrow toward it, and forgets it when nothing is', () => {
        withStreet();
        host.comes({ slots: [2], kind: 'attack' as never, seconds: 3 });
        expect(host.incoming).toMatchObject({ slots: [2] });
        expect(host.alerts.active()).toHaveLength(1);
        host.comes({ slots: [], kind: 'attack' as never, seconds: 0 });
        expect(host.incoming).toBeUndefined();
        expect(host.alerts.active()).toHaveLength(1);
    });

    it('names the process a shot is on in the log, and clears the shot when it is idle', () => {
        const printed: string[] = [];
        bus.on('terminal.printed', (line) => printed.push(line.text));
        const street = withStreet();
        host.husks([{ slot: 4, pid: 4321 } as never]);
        expect(street.husks).toHaveBeenCalledWith([{ slot: 4, pid: 4321 }]);
        host.shotted({ phase: 'charging', seconds: 1, slots: [4], punch: false });
        expect(host.shot).toMatchObject({ phase: 'charging', slots: [4] });
        expect(printed.at(-1)).toContain('4321');
        host.shotted({ phase: 'idle', seconds: 0, slots: [], punch: false });
        expect(host.shot).toBeUndefined();
    });

    it('puts the crew above to point down the ways on offer, and lets go of the head when none is', () => {
        const street = withStreet();
        host.offer(['train'] as never, { train: ['#fff'] });
        expect(street.parts.crew.points).toBeDefined();
        host.offer(undefined);
        expect(host.offered).toBeUndefined();
    });

    it('aims a zap at where its target is on the view, and a pulse leaves the glove all ways', () => {
        const street = withStreet();
        host.acted({ verb: 'zap', thing: 'husk', detail: 5 } as never);
        const aimed = street.fightFx.where.mock.calls.length;
        expect(aimed).toBeGreaterThan(0);
        street.fightFx.where.mockClear();
        host.acted({ verb: 'zap', thing: 'husk', detail: 5, pulse: true } as never);
        expect(street.fightFx.where.mock.calls.length).toBe(aimed - 1);
    });

    it('flashes red for a hit, and dodges what is thrown', () => {
        withStreet();
        host.acted({ verb: 'hit', thing: 'drone' } as never);
        expect(host.alerts.active().some((a) => a.kind === 'hit')).toBe(true);
        expect(() => host.acted({ verb: 'dodge', thing: 'bolt' } as never)).not.toThrow();
    });

    it('names a lock lost without a pid, and a null target once', () => {
        const printed: string[] = [];
        bus.on('terminal.printed', (line) => printed.push(line.text));
        host.tracked([0, 0, 5], 'null');
        host.tracked([0, 0, 5], 'null');
        host.tracked(undefined);
        host.tracked([0, 0, 5], undefined, 77);
        expect(printed.filter((t) => t.includes('NULL TARGET'))).toHaveLength(1);
        expect(printed.some((t) => t.includes('77'))).toBe(true);
    });

    it('leaves where it is when asked to go nowhere, and carries on once the way in is open', () => {
        host.goTo({ from: HUB_ID, to: 'nowhere' });
        expect(host.current?.id).toBe(HUB_ID);
        host.reset('nowhere');
        expect(host.current?.id).toBe(HUB_ID);
        host.reset('about');
        expect(host.current?.id).toBe('about');
    });

    it('lands on the wrecked car’s roof at the first leap, and off its end at the last, and for no other move', () => {
        const street = withStreet();
        const moved = (move: string, way = 'wreck') => bus.emit('city.moved' as never, { move, way } as never);
        moved('step');
        moved('leap', 'other');
        expect(street.landOn).not.toHaveBeenCalled();
        moved('leap', WRECK_WAY);
        expect(street.landOn).toHaveBeenCalledTimes(1);
        street.train.broke = 1;
        moved('leap', WRECK_WAY);
        expect(street.leaveCar).toHaveBeenCalledTimes(1);
    });

    it('boards the street’s train as the car gives', () => {
        const street = withStreet();
        bus.emit('city.gave' as never, {} as never);
        expect(street.board).toHaveBeenCalledTimes(1);
    });

    it('takes the canvas’s shape for the view, and a wide one when it has none', () => {
        expect(host.aspect).toBeCloseTo(1600 / 900);
        const flat = { ...canvas, clientWidth: 0, clientHeight: 0 } as unknown as HTMLCanvasElement;
        const empty = new WorldHost({
            scene: createFakeScene(),
            canvas: flat,
            shaders: new ShaderLibrary(),
            voxels: fakeVoxels(),
            parts: partsWithoutArms(),
            app: APP,
            settings: new Settings({ matches: () => false }),
            events: new EventBus<Events>().as('test'),
            watcher: { snapshot: () => undefined },
            ...services()
        });
        expect(empty.aspect).toBeCloseTo(16 / 9);
    });

    it('disposes every realm on exit and clears the wipe', async () => {
        await host.onExit();
        for (const id of ['hub', 'about', 'experience', 'projects', 'skills', 'contact']) {
            expect(realm(id).dispose).toHaveBeenCalledOnce();
        }
        expect(onCover).toHaveBeenLastCalledWith(0, expect.anything());
    });
});
