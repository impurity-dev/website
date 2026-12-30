import { describe, expect, it, vi } from 'vitest';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { Settings } from '#lib/core/runtime/settings';
import { Alerts } from './visor/alert/visor-alerts';
import { FrameSystems } from './frame-systems';
import type { WorldHost } from './host';

type Shot = { phase: string; seconds: number; slots: number[]; punch: boolean };

/** A host with just what the deck's aim reads: the shot, what is coming, the street's bodies and holds, the visor's alerts. */
const setup = ({ reduced = false } = {}) => {
    const bodies = new Map<number, Vec3Tuple>([
        [0, [10, 2, 0]],
        [1, [0, 2, 10]]
    ]);
    const held = new Set<number>();
    let maw: Vec3Tuple | undefined;
    const pursuer = {
        phase: 'shut',
        closeness: 0,
        shown: false,
        looking: false,
        tracked: () => (pursuer.shown && (pursuer.phase === 'gnashing' || pursuer.phase === 'gaining' || pursuer.phase === 'lookback') ? ([0, 22, 120] as Vec3Tuple) : undefined),
        world: () => (pursuer.shown ? ([0, 22, 120] as Vec3Tuple) : undefined),
        lookedAt: () => (pursuer.looking ? ([0, 22, 120] as Vec3Tuple) : undefined)
    };
    let thrown: { at: Vec3Tuple; left: number; slot: number; from: Vec3Tuple } | undefined;
    const hub = {};
    const alerts = new Alerts();
    const host = {
        shot: undefined as Shot | undefined,
        incoming: undefined as { slots: number[]; kind: string; seconds: number } | undefined,
        current: hub,
        hub,
        jump: undefined,
        intro: { playing: false },
        street: {
            eye: [0, 2, 0] as Vec3Tuple,
            sight: () => maw && { at: maw, left: 1, t: 0, maw: true },
            parts: { pursuer },
            thrown: { at: () => thrown },
            fightFx: {
                holds: (slot: number) => held.has(slot),
                locked: () => [...bodies].map(([slot, at]) => ({ slot, pid: 4000 + slot, at }))
            }
        },
        alerts,
        alerted: vi.fn(),
        tracked: vi.fn((at: Vec3Tuple | undefined, status?: 'null', pid?: number, fritz = false) => alerts.track(at, status, pid, fritz)),
        player: { parallax: { swinging: false }, feet: { standing: true }, gesture: vi.fn() }
    };
    const frames = new FrameSystems({ host: host as unknown as WorldHost, events: {} as never, settings: new Settings({ matches: () => reduced }), canvas: {} as never });
    const inside = frames as unknown as {
        aimedAt: () => Vec3Tuple | undefined;
        onTarget: () => readonly number[];
        trackIncoming: () => void;
        glitchByMouth: (wall: number) => void;
        pursuit: (aim: Vec3Tuple | undefined) => { moment: () => Vec3Tuple | undefined; lookback: () => Vec3Tuple | undefined };
        blips: (travelling: boolean) => { at: Vec3Tuple; kind: string }[];
        keepPace: (wall: number) => void;
        thrown: () => { pid: number; at: Vec3Tuple; kind: string; seconds: number }[];
        landed: () => void;
    };
    return { frames, inside, host, held, alerts, pursuer, setMaw: (at: Vec3Tuple | undefined) => void (maw = at), setThrown: (t: typeof thrown) => void (thrown = t) };
};

describe('FrameSystems, what the deck is on', () => {
    it('holds the head on a lone shot’s target from the charge to the end of its dissolve, at the point the visor locks on', () => {
        const { inside, host } = setup();
        host.shot = { phase: 'charging', seconds: 1.2, slots: [0], punch: false };
        expect(inside.aimedAt()).toEqual([10, 2, 0]);
        host.shot.phase = 'dissolving';
        expect(inside.aimedAt()).toEqual([10, 2, 0]);
        host.shot.slots = [0, 1];

        expect(inside.aimedAt()).toBeUndefined();
    });

    it('lets go of the lock, the head and the outline together: on, while the body is still held, after the shot recoils', () => {
        const { inside, host, held } = setup();
        host.shot = { phase: 'recoiling', seconds: 0.3, slots: [0], punch: false };
        held.add(0);
        expect(inside.onTarget()).toEqual([0]);
        expect(inside.aimedAt()).toEqual([10, 2, 0]);
        held.delete(0);

        expect(inside.onTarget()).toEqual([]);
        expect(inside.aimedAt()).toBeUndefined();
    });

    it('has no aim for a blow: the right arm throws it', () => {
        const { inside, host } = setup();
        host.shot = { phase: 'charging', seconds: 0.2, slots: [0], punch: true };

        expect(inside.onTarget()).toEqual([]);
    });
});

describe('FrameSystems, one coming at you', () => {
    it('scans and locks on it, as on the alleys’ man, until a shot is on it, and lets go once', () => {
        const { inside, host, alerts } = setup();
        host.incoming = { slots: [1], kind: 'attack', seconds: 2 };
        inside.trackIncoming();
        expect(alerts.tracking).toEqual([0, 2, 10]);
        expect(alerts.trackedPid).toBe(4001);
        expect(alerts.glitch).toBe(0);
        host.shot = { phase: 'charging', seconds: 1.2, slots: [1], punch: false };
        inside.trackIncoming();
        expect(alerts.tracking).toBeUndefined();
        inside.trackIncoming();

        expect(host.tracked).toHaveBeenCalledTimes(2);
    });
});

describe('FrameSystems, a mouth breaking out', () => {
    it('tries to lock on it while it breaks out, glitching as on the alleys’ man, and lets go after', () => {
        const { inside, alerts, setMaw, host } = setup();
        setMaw([3, 20, 40]);
        inside.trackIncoming();
        expect(alerts.tracking).toEqual([3, 20, 40]);
        expect(alerts.trackedPid).toBeUndefined();
        expect(alerts.glitch).toBeGreaterThan(0.5);
        host.incoming = { slots: [1], kind: 'attack', seconds: 2 };
        inside.trackIncoming();
        expect(alerts.trackedPid).toBe(4001);
        host.incoming = undefined;
        setMaw(undefined);
        inside.trackIncoming();

        expect(alerts.tracking).toBeUndefined();
    });
});

describe('FrameSystems, the pace', () => {
    it('slows the world while the head swings a long way round, never under reduced motion', () => {
        const swing = setup();
        swing.host.player.parallax.swinging = true;
        for (let i = 0; i < 60; i++) swing.inside.keepPace(1 / 30);
        expect(swing.frames.pace.now).toBeCloseTo(0.5, 2);
        swing.host.player.parallax.swinging = false;
        for (let i = 0; i < 60; i++) swing.inside.keepPace(1 / 30);
        expect(swing.frames.pace.now).toBeCloseTo(1, 2);
        const reduced = setup({ reduced: true });
        reduced.host.player.parallax.swinging = true;
        for (let i = 0; i < 60; i++) reduced.inside.keepPace(1 / 30);

        expect(reduced.frames.pace.now).toBe(1);
    });
});

describe('FrameSystems, a thing thrown at you', () => {
    it('is a hurled threat on the visor, where it is now, closing as it comes; none once the deck is on it', () => {
        const { inside, host, setThrown } = setup();
        expect(inside.thrown()).toEqual([]);
        setThrown({ at: [5, 3, 20], left: 2.5, slot: 10_003, from: [0, 5, 40] });
        expect(inside.thrown()).toEqual([{ pid: -10_003, at: [5, 3, 20], kind: 'hurled', seconds: 2.5 }]);
        host.shot = { phase: 'charging', seconds: 1.2, slots: [10_003], punch: false };

        expect(inside.thrown()).toEqual([]);
    });
});

describe('FrameSystems, the mouth that pursues', () => {
    it('glitches the visor only while it is gaining on you, pointing at it, and the nearer the more often', () => {
        const { inside, host, pursuer } = setup();
        Object.assign(pursuer, { phase: 'gnashing', closeness: 1, shown: true });
        for (let i = 0; i < 100; i++) inside.glitchByMouth(0.1);
        expect(host.alerted).not.toHaveBeenCalled();
        const count = (closeness: number) => {
            host.alerted.mockClear();
            Object.assign(pursuer, { phase: 'gaining', closeness });
            for (let i = 0; i < 300; i++) inside.glitchByMouth(0.1);
            return host.alerted.mock.calls.length;
        };
        const [far, near] = [count(0.2), count(1)];
        expect(far).toBeGreaterThan(0);
        expect(near).toBeGreaterThan(far * 2);
        expect(host.alerted).toHaveBeenLastCalledWith({ kind: 'glitch', at: [0, 22, 120], seconds: expect.any(Number) });
    });

    it('is scanned as a mouth breaking out is (tried to lock on) whenever it is behind you, and the visor is on the fritz', () => {
        const { inside, host, pursuer } = setup();
        Object.assign(pursuer, { phase: 'gaining', closeness: 0.5, shown: true });
        inside.trackIncoming();
        expect(host.tracked).toHaveBeenLastCalledWith([0, 22, 120], undefined, undefined, true);
        Object.assign(pursuer, { phase: 'gnashing' });
        inside.trackIncoming();
        expect(host.tracked).toHaveBeenLastCalledWith([0, 22, 120], undefined, undefined, true);
        Object.assign(pursuer, { phase: 'gone' });
        inside.trackIncoming();
        expect(host.tracked).toHaveBeenLastCalledWith(undefined, undefined, undefined, false);
    });
});

describe('FrameSystems, the head and the radar at the mouth that pursues', () => {
    it('turns the head to it only in its look back, never as a moment, and shows it on the radar while it is drawn', () => {
        const { inside, host, pursuer } = setup();
        Object.assign(pursuer, { phase: 'gaining', closeness: 0.5, shown: true, looking: false });
        const behind = inside.pursuit(undefined);
        expect(behind.moment()).toBeUndefined();
        expect(behind.lookback()).toBeUndefined();
        pursuer.looking = true;
        expect(behind.lookback()).toEqual([0, 22, 120]);
        Object.assign(host.street, { people: { npcs: () => [], glitchers: () => [] }, targets: () => [], walk: { tear: 0 }, manAt: () => undefined });
        (host.street.thrown as { at: () => undefined }).at = () => undefined;
        Object.assign(host, { offered: [], tones: {} });
        Object.assign(host.player, { pose: () => ({ position: [0, 2, 0] }) });
        const radar = inside.blips(false);
        expect(radar).toContainEqual({ at: [0, 22, 120], kind: 'maw' });
        pursuer.shown = false;
        expect(inside.blips(false).some((b) => b.kind === 'maw')).toBe(false);
    });
});

describe('FrameSystems, the pounce on the wrecked car', () => {
    const wreck = (pounced: number | undefined) => ({ run: 'wrecking', pounced });

    it('flashes the visor and jolts you once as the one that follows lands on it, and not before', () => {
        const { inside, host } = setup();
        const street = host.street as unknown as { train: unknown };
        street.train = wreck(undefined);
        inside.landed();
        street.train = wreck(-0.1);
        inside.landed();
        expect(host.alerted).not.toHaveBeenCalled();
        street.train = wreck(0.02);
        inside.landed();
        inside.landed();
        street.train = wreck(1);
        inside.landed();
        expect(host.alerted).toHaveBeenCalledTimes(1);
        expect(host.alerted).toHaveBeenCalledWith({ kind: 'hit' });
        expect(host.player.gesture).toHaveBeenCalledTimes(1);
        expect(host.player.gesture).toHaveBeenCalledWith('jolt');
    });

    it('is felt again on the next wreck, but never under reduced motion', () => {
        const { inside, host } = setup();
        const street = host.street as unknown as { train: unknown };
        street.train = wreck(0.1);
        inside.landed();
        street.train = { run: 'running' };
        inside.landed();
        street.train = wreck(0.1);
        inside.landed();
        expect(host.alerted).toHaveBeenCalledTimes(2);
        const calm = setup({ reduced: true });
        (calm.host.street as unknown as { train: unknown }).train = wreck(0.1);
        calm.inside.landed();
        expect(calm.host.alerted).not.toHaveBeenCalled();
        expect(calm.host.player.gesture).not.toHaveBeenCalled();
    });
});
