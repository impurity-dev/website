import { describe, expect, it, vi } from 'vitest';
import type { View } from '#lib/engine/scene/framing';
import type { Vec3Tuple } from '#lib/engine/math/math';
import { aimOf, GLANCE, Hud, placeMarkers, tagsOf } from './hud';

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
        expect(visor.mock.calls.at(-1)![0].beams).toEqual([{ x: 50, y: 50, id: 3, from: [31.3, 88] }]);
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
