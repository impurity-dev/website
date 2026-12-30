import { describe, expect, it, vi } from 'vitest';
import type { View } from '#lib/engine/scene/framing';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { aimOf, blipOf, GLANCE, Hud, placeMarkers, RADAR_REACH, tagsOf } from './hud';

const view: View = { pose: { position: [0, 0, 0], target: [0, 0, 10] }, fov: 1, aspect: 1 };

describe('what is laid over the world', () => {
    it('puts markers where their things are on screen, and hides those behind', () => {
        const [ahead, behind] = placeMarkers(
            [
                { id: 'a', label: 'a', at: [0, 0, 20] },
                { id: 'b', label: 'b', at: [0, 0, -20] }
            ] as never,
            view
        );
        expect(ahead).toMatchObject({ shown: true, x: 50, y: 50 });
        expect(behind).toMatchObject({ shown: false });
    });

    it('locks on what is held, or offers the command for what is looked at, telling only changes', () => {
        const emit = vi.fn();
        const visor = vi.fn();
        const hud = new Hud({
            events: { emit } as never,
            listeners: { markers: vi.fn(), visor }
        });
        const regard = vi.fn();
        const sights = [
            {
                key: 'claw',
                at: [0, 0, 10] as [number, number, number],
                label: 'claw',
                command: 'look claw'
            }
        ];
        hud.regard({ view, held: undefined, sights, looking: true, regard });
        expect(regard).toHaveBeenLastCalledWith('claw', GLANCE);
        expect(emit).toHaveBeenLastCalledWith('world.regarded', { command: 'look claw' });
        expect(visor.mock.calls.at(-1)![0].lock).toMatchObject({ label: 'claw' });
        hud.regard({ view, held: undefined, sights, looking: true, regard });
        expect(emit).toHaveBeenCalledTimes(1);
        expect(visor).toHaveBeenCalledTimes(1);
        hud.regard({
            view,
            held: { what: 'arcade:bell', at: [0, 0, 10], amount: 0.8 },
            sights,
            looking: false,
            regard
        });
        expect(regard).toHaveBeenLastCalledWith('arcade:bell', 0.8);
        expect(emit).toHaveBeenLastCalledWith('world.regarded', { command: undefined });
        expect(visor.mock.calls.at(-1)![0].lock).toMatchObject({
            label: 'arcade:bell',
            strength: 0.8
        });
    });

    it('tells the shot, what it is aimed at, and what is coming, each where it is on screen or at the edge toward it', () => {
        const visor = vi.fn();
        const hud = new Hud({ events: { emit: vi.fn() } as never, listeners: { markers: vi.fn(), visor } });
        hud.regard({
            view,
            held: undefined,
            sights: undefined,
            looking: false,
            regard: vi.fn(),
            shot: { phase: 'charging', seconds: 0.5 },
            locked: [{ pid: 7, at: [0, 0, 10] }],
            threats: [
                { pid: 7, at: [0, 0, 10], kind: 'attacking', seconds: 2 },
                { pid: 8, at: [-30, 0, 5], kind: 'hurled', seconds: 1.234 },
                { pid: 9, at: [0, 0, -10], kind: 'attacking', seconds: 1 }
            ]
        });
        const sees = visor.mock.calls.at(-1)![0];

        expect(sees.shot).toEqual({ phase: 'charging', seconds: 0.5 });
        expect(sees.locks).toEqual([{ pid: 7, x: 50, y: 50, off: false, body: { y: expect.any(Number), h: expect.any(Number) } }]);
        expect(sees.locks[0].body!.h).toBeGreaterThan(0);
        expect(sees.threats[0]).toMatchObject({ pid: 7, x: 50, y: 50, off: false, kind: 'attacking' });
        // off to the left: an arrow at the left edge, to turn toward; behind: off too
        expect(sees.threats[1]).toMatchObject({ off: true, kind: 'hurled', seconds: 1.2 });
        expect(sees.threats[1].x).toBeLessThan(10);
        expect(sees.threats[2].off).toBe(true);
    });

    it('shows no shot, lock or threat when there is none', () => {
        const visor = vi.fn();
        const hud = new Hud({ events: { emit: vi.fn() } as never, listeners: { markers: vi.fn(), visor } });
        hud.regard({ view, held: undefined, sights: undefined, looking: false, regard: vi.fn() });

        expect(visor.mock.calls.at(-1)![0]).toMatchObject({ shot: undefined, locks: [], threats: [] });
    });

    it('fires the shot from the deck on your arm to what it takes', () => {
        const visor = vi.fn();
        const hud = new Hud({
            events: { emit: vi.fn() } as never,
            listeners: { markers: vi.fn(), visor }
        });
        hud.regard({
            view,
            held: undefined,
            sights: [],
            looking: false,
            regard: vi.fn(),
            shots: [{ at: [0, 0, 20], id: 3 }],
            from: [31.25, 88.04]
        });
        expect(visor.mock.calls.at(-1)![0].beams).toEqual([{ x: 50, y: 50, id: 3, pulse: false, from: [31.3, 88] }]);
    });

    it('says how far up or down the head is, and how far the view is zoomed in', () => {
        const visor = vi.fn();
        const hud = new Hud({ events: { emit: vi.fn() } as never, listeners: { markers: vi.fn(), visor } });
        const ask = (zoom?: number, tipped = view) => hud.regard({ view: tipped, held: undefined, sights: undefined, looking: false, regard: vi.fn(), zoom });
        ask();
        expect(visor.mock.calls.at(-1)![0]).toMatchObject({ pitch: 0, zoom: 1 });
        ask(2.26);
        expect(visor.mock.calls.at(-1)![0].zoom).toBe(2.3);
        const up = { ...view, pose: { position: view.pose.position, target: [view.pose.target[0], view.pose.position[1] + 10, view.pose.target[2]] as Vec3Tuple } };
        ask(1, up);
        expect(visor.mock.calls.at(-1)![0].pitch).toBeGreaterThan(20);
    });

    it('colours a way by whoever points down it, two colours where they disagree', () => {
        const visor = vi.fn();
        const hud = new Hud({
            events: { emit: vi.fn() } as never,
            listeners: { markers: vi.fn(), visor }
        });
        hud.regard({
            view,
            held: undefined,
            sights: undefined,
            looking: false,
            regard: vi.fn(),
            aims: [
                { word: 'a', at: [0, 0, 20], tones: ['#ffb454', '#5ccfe6'] },
                { word: 'b', at: [0, 0, 20] }
            ]
        });
        const { aims } = visor.mock.calls.at(-1)![0];
        expect(aims[0].tones).toEqual(['#ffb454', '#5ccfe6']);
        expect(aims[1].tones).toEqual([]);
    });

    it('puts a crosshair on every way on offer, at the edge pointing the way if it is out of view', () => {
        const ahead = aimOf(view, [0, 0, 20], 'cd train', 0.5);
        expect(ahead).toMatchObject({ x: 50, y: 50, off: false, held: 0.5, label: 'cd train' });
        // off to the right, and behind on the left: kept on the edge, the side it lies
        const right = aimOf(view, [40, 0, 10], 'cd gantry', 0);
        expect(right.off).toBe(true);
        expect(right.x).toBeGreaterThan(90);
        const behind = aimOf(view, [-5, 0, -20], 'cd door', 0);
        expect(behind.off).toBe(true);
        expect(behind.x).toBeLessThan(10);
        for (const aim of [right, behind]) {
            expect(aim.x).toBeLessThanOrEqual(94);
            expect(aim.x).toBeGreaterThanOrEqual(6);
            expect(aim.y).toBe(50);
        }
    });
});

describe('the tags over processes', () => {
    const at = (z: number, pid: number, chaser: boolean) => ({
        pid,
        chaser,
        at: [0, 0, z] as [number, number, number]
    });

    it('shows the pack wherever it is, and the others only where they are seen', () => {
        const tags = tagsOf(view, [at(-20, 400, true), at(-20, 410, false), at(20, 411, false)]);
        expect(tags.map((t) => t.pid)).toEqual([400, 411]);
        expect(tags[0]).toMatchObject({ off: true });
    });

    it('keeps to a few, clear of the HUD above and the prompt below', () => {
        const many = Array.from({ length: 8 }, (_, i) => at(-20, 400 + i, true));
        const tags = tagsOf(view, many);
        expect(tags).toHaveLength(3);
        for (const tag of tags) {
            expect(tag.y).toBeGreaterThanOrEqual(16);
            expect(tag.y).toBeLessThanOrEqual(80);
        }
    });

    it('offers the nearest of several things looked at, none that are behind the head, and nothing for a held thing out of sight', () => {
        const emit = vi.fn();
        const visor = vi.fn();
        const hud = new Hud({ events: { emit } as never, listeners: { markers: vi.fn(), visor } });
        const regard = vi.fn();
        const sights = [
            { key: 'far', at: [6, 0, 10] as [number, number, number], label: 'far', command: 'look far' },
            { key: 'near', at: [1, 0, 10] as [number, number, number], label: 'near', command: 'look near' },
            { key: 'behind', at: [0, 0, -10] as [number, number, number], label: 'behind', command: 'look behind' }
        ];
        hud.regard({ view, held: undefined, sights, looking: true, regard });
        expect(emit).toHaveBeenLastCalledWith('world.regarded', { command: 'look near' });
        expect(visor.mock.calls.at(-1)![0].lock).toMatchObject({ label: 'near' });
        hud.regard({ view, held: { what: 'thing/behind', at: [0, 0, -10], amount: 0.5 }, sights, looking: false, regard });
        expect(visor.mock.calls.at(-1)![0].lock).toBeUndefined();
        expect(regard).toHaveBeenLastCalledWith('thing/behind', 0.5);
        hud.regard({ view, held: undefined, sights: undefined, looking: true, regard });

        expect(emit).toHaveBeenLastCalledWith('world.regarded', { command: undefined });
    });

    it('does not look for what to offer when the head is not turned away, or when something is held', () => {
        const emit = vi.fn();
        const hud = new Hud({ events: { emit } as never, listeners: { markers: vi.fn(), visor: vi.fn() } });
        const sights = [{ key: 'a', at: [0, 0, 10] as [number, number, number], label: 'a', command: 'look a' }];
        hud.regard({ view, held: undefined, sights, looking: false, regard: vi.fn() });

        expect(emit).not.toHaveBeenCalled();
    });
});

describe('the radar', () => {
    it('puts what is ahead at the top and what is to the right at the right, the way the view sees them', () => {
        const yaw = Math.PI / 2;
        const ahead = blipOf([0, 0, 0], yaw, [0, 0, 20], 'npc');
        const right = blipOf([0, 0, 0], yaw, [20, 0, 0], 'npc');
        const behind = blipOf([0, 0, 0], yaw, [0, 0, -20], 'npc');

        expect(ahead.y).toBeGreaterThan(0.2);
        expect(Math.abs(ahead.x)).toBeLessThan(0.01);
        expect(behind.y).toBeLessThan(-0.2);
        // (the same side as the view puts it)
        expect(Math.sign(right.x)).toBe(Math.sign(aimOf(view, [20, 0, 10], '', 0).x));
    });

    it('holds what is out of reach at the edge, marked far, and scales what is in it', () => {
        const near = blipOf([0, 0, 0], 0, [RADAR_REACH / 2, 0, 0], 'enemy');
        const far = blipOf([0, 0, 0], 0, [RADAR_REACH * 3, 0, 0], 'enemy');

        expect(Math.hypot(near.x, near.y)).toBeCloseTo(0.5, 1);
        expect(far.far).toBe(true);
        expect(Math.hypot(far.x, far.y)).toBeCloseTo(1, 1);
    });
});

describe('the cursor', () => {
    const hudWith = () => {
        const visor = vi.fn();
        const hud = new Hud({ events: { emit: vi.fn() } as never, listeners: { markers: vi.fn(), visor } });
        const frame = (extra: Record<string, unknown>) => {
            hud.regard({ view, held: undefined, sights: [], looking: false, regard: vi.fn(), wall: 0.1, ...extra });
            return visor.mock.calls.at(-1)![0].cursor as { x: number; y: number };
        };
        return { frame };
    };

    it('rests in the middle, travels to what the visor has a lock on a little each frame, and comes back', () => {
        const { frame } = hudWith();
        const tracking: Vec3Tuple = [6, 0, 20];
        expect(frame({})).toEqual({ x: 50, y: 50 });
        const first = frame({ alerts: { active: [], glitch: 0, tracking } });
        const later = frame({ alerts: { active: [], glitch: 0, tracking } });

        expect(first.x).toBeGreaterThan(50);
        expect(later.x).toBeGreaterThan(first.x);
        let back = later;
        for (let i = 0; i < 40; i++) back = frame({});
        expect(back).toEqual({ x: 50, y: 50 });
    });

    it('goes to the one target of a shot, but stays in the middle for a sweep of them, and under reduced motion does not travel but lands', () => {
        const { frame } = hudWith();
        expect(
            frame({
                locked: [
                    { pid: 1, at: [6, 0, 20] },
                    { pid: 2, at: [-6, 0, 20] }
                ]
            })
        ).toEqual({ x: 50, y: 50 });
        const snapped = frame({ locked: [{ pid: 1, at: [6, 0, 20] }], reduced: true });

        expect(snapped.x).toBeGreaterThan(55);
    });
});

describe('what the visor tells of alerts, targets and a held scan', () => {
    const make = () => {
        const emit = vi.fn();
        const visor = vi.fn();
        const hud = new Hud({ events: { emit } as never, listeners: { markers: vi.fn(), visor } });
        const ask = (over: Record<string, unknown>) => hud.regard({ view, held: undefined, sights: undefined, looking: false, regard: vi.fn(), ...over } as never);
        return { emit, visor, ask };
    };

    it('tells the processes in sight only when the set of them changes', () => {
        const { emit, ask } = make();
        const targets = [{ pid: 4, chaser: false, at: [0, 0, 10] as Vec3Tuple }];
        ask({ targets });
        ask({ targets });
        expect(emit.mock.calls.filter(([name]) => name === 'world.targets')).toEqual([['world.targets', { pids: [4] }]]);
        ask({ targets: [] });
        expect(emit).toHaveBeenLastCalledWith('world.targets', { pids: [] });
    });

    it('puts a tracked process’s pid on its tracking, and where an alert points, and where it points nowhere', () => {
        const { visor, ask } = make();
        ask({
            alerts: {
                active: [
                    { id: 1, kind: 'warning', at: [0, 0, 10], left: 1, total: 2 },
                    { id: 2, kind: 'hit', at: undefined, left: 1, total: 4 }
                ],
                glitch: 0,
                tracking: [0, 0, 10],
                status: 'null',
                pid: 12
            }
        });
        const sees = visor.mock.calls.at(-1)![0];
        expect(sees.tracking).toMatchObject({ x: 50, y: 50, off: false, status: 'null', pid: 12 });
        expect(sees.alerts[0]).toMatchObject({ level: 0.5, at: { x: 50, y: 50, off: false } });
        expect(sees.alerts[1]).toMatchObject({ level: 0.25, at: undefined });
    });

    it('tracks without a pid when it has none, and a lone lock off the view leaves the cursor to the typed look', () => {
        const { visor, ask } = make();
        ask({ alerts: { active: [], glitch: 0, tracking: [0, 0, 10] }, locked: [{ pid: 1, at: [90, 0, 10] }] });
        const sees = visor.mock.calls.at(-1)![0];
        expect('pid' in sees.tracking).toBe(false);
        expect(sees.locks[0]).toMatchObject({ off: true, body: undefined });
    });

    it('names a way held by what is being typed, and not one that is not', () => {
        const { visor, ask } = make();
        ask({
            aims: [
                { word: 'a', at: [0, 0, 20] },
                { word: 'b', at: [0, 0, 20] }
            ],
            held: { what: 'street:way:a', at: [0, 0, 20], amount: 0.7 }
        });
        const aims = visor.mock.calls.at(-1)![0].aims;
        expect(aims.map((a: { held: number }) => a.held).sort()).toEqual([0, 0.7]);
    });
});
