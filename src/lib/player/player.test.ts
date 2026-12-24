import { describe, expect, it, vi } from 'vitest';
import { EventBus } from '#lib/core/messaging/bus';
import { Settings } from '#lib/core/runtime/settings';
import type { Pose } from '#lib/engine/cameras/director';
import type { Realm } from '#lib/engine/scene/realm';
import { Player, PlayerParts } from './world';

type PlayerProps = ConstructorParameters<typeof Player>[0];
type Bus = PlayerProps['events'] & { emit: (name: never, payload: never) => void };

const eyes: Pose = { position: [0, 6, 0], target: [0, 6, 10] };

const make = (hub = true, over: Partial<PlayerParts> = {}) => {
    const rig = {
        ceiling: 0,
        firstPerson: false,
        fov: 1,
        dragging: false,
        lookedAway: false,
        attach: vi.fn(),
        update: vi.fn(),
        dispose: vi.fn(),
        head: () => eyes,
        pose: () => eyes,
        setPose: vi.fn(),
        setFov: vi.fn(),
        setRoll: vi.fn(),
        resetOrbit: vi.fn(),
        turn: vi.fn(),
        faceAhead: vi.fn()
    };
    const body = {
        dispose: vi.fn(),
        raise: vi.fn(),
        act: vi.fn(),
        move: vi.fn(),
        reset: vi.fn(),
        update: vi.fn(() => ({
            corners: [
                [0, 0],
                [100, 0],
                [100, 100],
                [0, 100]
            ],
            power: 'on',
            emitter: [800, 450]
        }))
    };
    const parts = Object.assign(new PlayerParts(), { rig: () => rig as never, viewModel: () => body as never, ...over });
    const bus = new EventBus<Record<string, never>>() as never as EventBus<Record<string, unknown>>;
    const sent = vi.spyOn(bus, 'emit');
    const onWrist = vi.fn();
    const canvas = { clientWidth: 1600, clientHeight: 900 } as HTMLCanvasElement;
    const player = new Player({
        settings: new Settings({ matches: () => false }),
        events: bus as never as Bus,
        heard: bus,
        canvas,
        parts,
        onWrist,
        avatar: { walked: 0 }
    });
    const realm = { rig: vi.fn(() => eyes), seenFrom: vi.fn(), stature: 6, fov: 1.2, ceiling: 30, locate: vi.fn(() => [1, 2, 3]) } as unknown as Realm;
    const say = (name: string, payload: unknown) => (bus as unknown as { emit: (n: string, p: unknown) => void }).emit(name, payload);
    say('world.shown', { realm, hub });
    return { player, rig, body, bus, sent, onWrist, realm, say };
};
const frame = () => ({ wall: 0.016, delta: 0.016 });

describe('Player', () => {
    it('rests the camera and is not ready until it is in a scene', () => {
        const { player } = make();

        expect(player.camera.machine.state).toBe('resting');
        expect(player.ready).toBe(false);
    });

    it('puts the camera in the scene looked at as the realm shown says, the arms held up if asked for first', () => {
        const { player, body, rig } = make();
        player.raise(true);
        player.enter({} as never, {} as never, eyes);

        expect(player.ready).toBe(true);
        expect(body.raise).toHaveBeenCalledWith(true);
        expect(rig.ceiling).toBe(30);
    });

    it('looks at the next realm shown as it says, and forgets what the head was on', () => {
        const { player, rig, say } = make();
        player.enter({} as never, {} as never, eyes);
        say('world.shown', { realm: { ceiling: 12, firstPerson: true }, hub: false });

        expect(rig.ceiling).toBe(12);
        expect(rig.firstPerson).toBe(true);
    });

    it('runs each phase of its frame on its own part: the camera, the rig, the lens, the eyes, the arms', () => {
        const { player, rig, body, realm, onWrist } = make();
        player.enter({} as never, {} as never, eyes);
        for (const phase of ['camera', 'rig', 'lens', 'eyes', 'arms'] as const) player.update(phase, frame());

        expect(rig.update).toHaveBeenCalledWith(0.016);
        expect(rig.setPose).toHaveBeenCalled();
        expect(rig.setFov).toHaveBeenCalledWith(1.2);
        expect(realm.seenFrom).toHaveBeenCalledWith(eyes.position, eyes.target);
        expect(body.update).toHaveBeenCalled();
        expect(onWrist).toHaveBeenCalledWith(expect.any(String), 'on');
        expect(player.emitter).toEqual([50, 50]);
    });

    it('zooms the lens in as it is asked to, easing there and back, and never past its most', () => {
        const { player, rig } = make();
        player.enter({} as never, {} as never, eyes);
        const lens = () => rig.setFov.mock.calls.at(-1)![0] as number;
        player.update('lens', frame());
        expect([player.zoom, lens()]).toEqual([1, 1.2]);
        player.zoomTo(1);
        const widths: number[] = [];
        for (let i = 0; i < 400; i++) {
            player.update('lens', frame());
            widths.push(lens());
        }
        // narrower and narrower, smoothly, never past the most
        expect(widths.every((w, i) => i === 0 || w <= widths[i - 1] + 1e-9)).toBe(true);
        expect(player.zoom).toBeGreaterThan(2.4);
        expect(player.zoom).toBeLessThanOrEqual(2.6 + 1e-9);
        expect(lens()).toBeLessThan(0.6);
        player.zoomTo(0);
        for (let i = 0; i < 600; i++) player.update('lens', frame());
        expect(player.zoom).toBeCloseTo(1, 1);
        expect(lens()).toBeCloseTo(1.2, 1);
    });

    it('counts the realm’s clock from when the visitor was last put down, and starts it again at home', () => {
        const { player } = make();
        player.enter({} as never, {} as never, eyes);
        player.update('rig', frame());
        player.update('rig', frame());

        expect(player.rigTime).toBeCloseTo(0.032);
        player.home();
        expect(player.rigTime).toBe(0);
    });

    it('tells the deck’s screen once, until it moves', () => {
        const { player, onWrist } = make();
        player.enter({} as never, {} as never, eyes);
        player.update('arms', frame());
        player.update('arms', frame());

        expect(onWrist).toHaveBeenCalledTimes(1);
    });

    it('fires the deck once, and sweeps when asked for more than once in a frame', () => {
        const { player, body } = make();
        player.enter({} as never, {} as never, eyes);
        player.fire([0.5, 0.5]);
        player.fire();
        expect(body.act.mock.calls.map((c) => c[0])).toEqual(['recoil', 'spray']);
        player.update('arms', frame());
        player.fire();

        expect(body.act.mock.calls.at(-1)?.[0]).toBe('recoil');
    });

    it('gives the camera to a trip when it sets off, and takes it back home when it lands', () => {
        const { player, say, sent } = make();
        say('world.travelling', { to: 'about', duration: 1 });
        expect(player.camera.machine.state).toBe('jumping');
        say('world.arrived', { to: 'about' });

        expect(player.camera.machine.state).toBe('resting');
        expect(player.rigTime).toBe(0);
        // the trip's end is told to whoever held the camera
        expect(sent).toHaveBeenCalledWith('camera.left', { mode: 'jumping' });
    });

    it('does nothing for an arrival it was not flying to', () => {
        const { player, say, sent } = make();
        say('world.arrived', { to: 'hub' });

        expect(player.camera.machine.state).toBe('resting');
        expect(sent).not.toHaveBeenCalledWith('camera.left', expect.anything());
    });

    it('is in the arrival’s hands while the cinematic plays, builds the arms whole again, and rests when it ends', () => {
        const { player, body, say, sent } = make();
        player.enter({} as never, {} as never, eyes);
        say('world.cinema', { playing: true });
        say('world.cinema', { playing: true });
        expect(player.camera.machine.state).toBe('cinematic');
        expect(body.reset).toHaveBeenCalled();
        say('world.cinema', { playing: false });

        expect(player.camera.machine.state).toBe('resting');
        expect(sent).toHaveBeenCalledWith('camera.left', { mode: 'cinematic' });
    });

    it('has the arms do what the cues say of an event, until it is let go', () => {
        const { player, body, say } = make();
        player.enter({} as never, {} as never, eyes);
        say('rewards.taken', { id: 'lens' });
        expect(body.act).toHaveBeenCalledWith('reach');
        player.dispose();
        say('rewards.taken', { id: 'lens' });

        expect(body.act).toHaveBeenCalledTimes(1);
    });

    it('lets the head turn the camera back ahead when a new line is about something', () => {
        const { player, rig } = make();
        player.enter({} as never, {} as never, eyes);
        player.face({ what: 'edge', strength: 1 });

        expect(rig.faceAhead).toHaveBeenCalled();
    });

    it('names the machines of the body for the admin map, the stance held inside the camera’s resting', () => {
        const { player } = make();
        const mounts = player.machines();

        expect(mounts[0]).toMatchObject({ under: '', machine: player.camera.machine });
        expect(mounts[1]).toMatchObject({ under: 'camera:resting', machine: player.feet.stance });
        expect(mounts.length).toBeGreaterThan(2);
    });

    it('lets go of the camera and the arms with itself, through its manager, and once', () => {
        const { player, rig, body } = make();
        player.enter({} as never, {} as never, eyes);
        player.dispose();
        player.dispose();

        expect(rig.dispose).toHaveBeenCalledOnce();
        expect(body.dispose).toHaveBeenCalledOnce();
    });

    it('forgets the arms on exit', () => {
        const { player } = make();
        player.enter({} as never, {} as never, eyes);
        player.exit();

        expect(player.body).toBeUndefined();
        expect(player.ready).toBe(false);
    });
});

describe('Player parts', () => {
    it('build the head through the parts it is given', () => {
        const head = { gesture: vi.fn(), clear: vi.fn(), regard: vi.fn(), faceAhead: vi.fn(), look: vi.fn(), update: vi.fn() } as never;
        const { player } = make(true, { head: () => head });

        expect(player.head).toBe(head);
    });
});
