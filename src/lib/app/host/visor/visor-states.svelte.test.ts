import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Visor as Sees } from './hud';
import Visor from './Visor.svelte';

const base = (over: Partial<Sees> = {}): Sees => ({
    heading: 90,
    pitch: 0,
    zoom: 1,
    lock: undefined,
    aims: [],
    tags: [],
    beams: [],
    shot: undefined,
    locks: [],
    threats: [],
    alerts: [],
    glitch: 0,
    chased: false,
    radar: [],
    cursor: { x: 50, y: 50 },
    tracking: undefined,
    ...over
});

let app: ReturnType<typeof mount> | undefined;
const show = (sees: Sees, props: Record<string, unknown> = {}) => {
    const target = document.body.appendChild(document.createElement('div'));
    app = mount(Visor, { target, props: { sees, onkill: vi.fn(), ...props } });
    flushSync();
    return target;
};

afterEach(() => {
    if (app) void unmount(app);
    app = undefined;
    document.body.innerHTML = '';
});

describe('the cursor’s readout, phase by phase', () => {
    it.each([
        ['charging', 'CHARGING', true],
        ['holding', 'CHARGED', false],
        ['firing', 'FIRE', false],
        ['dissolving', 'TARGET ERASED', false],
        ['recoiling', 'TARGET ERASED', false],
        ['recharging', 'RECHARGING', true]
    ] as const)('says %s as %s, with a filling bar only where it fills', (phase, says, bar) => {
        const target = show(base({ shot: { phase, seconds: 1 } }));
        expect(target.querySelector('.readout b')?.textContent).toBe(says);
        expect(target.querySelector('.readout .bar') !== null).toBe(bar);
    });

    it('puts the cursor in the middle when it has none, and holds the diamond while locked', () => {
        const target = show(base({ cursor: undefined as never, lock: { x: 30, y: 40, label: 'arc', strength: 1 } }));
        const centre = target.querySelector<HTMLElement>('.centre')!;
        expect(centre.style.left).toBe('50%');
        expect(centre.classList.contains('held')).toBe(true);
    });

    it('reads out the time of an open event on the right of the cursor', () => {
        const target = show(base(), { clock: { left: 2, seconds: 8 } });
        expect(target.querySelector('.num.right')?.textContent).toContain('2.0');
        expect(target.querySelector('.clock')).not.toBeNull();
        expect(show(base()).querySelector('.num.right')).toBeNull();
    });
});

describe('the ways, the tags, the threats and the shots', () => {
    it('shows a way held, faded while another is typed, at the west or east edge, and in two tones', () => {
        const aims = [
            { x: 6, y: 50, label: 'west', held: 0, off: true, tones: [] },
            { x: 94, y: 50, label: 'east', held: 0, off: true, tones: ['#f00', '#0f0'] },
            { x: 50, y: 30, label: 'near', held: 0.5, off: false, tones: ['#f00'] }
        ];
        const target = show(base({ aims }));
        const by = (label: string) => [...target.querySelectorAll('.aim')].find((a) => a.textContent?.includes(label))!;
        expect(by('west').classList.contains('west')).toBe(true);
        expect(by('west').classList.contains('faded')).toBe(true);
        expect(by('east').classList.contains('east')).toBe(true);
        expect(by('east').classList.contains('split')).toBe(true);
        expect(by('near').classList.contains('held')).toBe(true);
        expect(by('near').classList.contains('faded')).toBe(false);
    });

    it('tags a process at the west or east edge, and a tap kills it', () => {
        const onkill = vi.fn();
        const target = show(
            base({
                tags: [
                    { x: 4, y: 50, pid: 11, off: true },
                    { x: 96, y: 50, pid: 12, off: true },
                    { x: 50, y: 50, pid: 13, off: false }
                ]
            }),
            { onkill }
        );
        const tag = (pid: number) => target.querySelector<HTMLButtonElement>(`[aria-label="kill process ${pid}"]`)!;
        expect(tag(11).classList.contains('west')).toBe(true);
        expect(tag(12).classList.contains('east')).toBe(true);
        expect(tag(13).classList.contains('west') || tag(13).classList.contains('east')).toBe(false);
        tag(12).click();
        expect(onkill).toHaveBeenCalledWith(12);
    });

    it('draws a beam as a line to where it lands, and a pulse where it leaves', () => {
        const target = show(
            base({
                beams: [
                    { id: 1, x: 70, y: 40, from: [20, 90], pulse: false },
                    { id: 2, x: 0, y: 0, from: [22, 91], pulse: true }
                ]
            })
        );
        expect(target.querySelectorAll('.shot line')).toHaveLength(2);
        expect(target.querySelectorAll('.pulse')).toHaveLength(1);
    });

    it('marks a threat in view with a bracket and one off it with an arrow', () => {
        const target = show(
            base({
                threats: [{ x: 50, y: 50, off: false, kind: 'rush', pid: 1, seconds: 2 } as never, { x: 3, y: 60, off: true, kind: 'rush', pid: 2, seconds: 2 } as never]
            })
        );
        expect(target.querySelector('[data-pid="1"] .bracket')).not.toBeNull();
        expect(target.querySelector('[data-pid="2"] .arrow')).not.toBeNull();
    });
});

describe('what the shot is aimed at', () => {
    const lock = (over = {}) => ({ x: 40, y: 50, off: false, pid: 7, body: { y: 50, h: 30 }, ...over });

    it.each([['charging'], ['holding']] as const)('outlines the body while %s, and READY shows only once charged', (phase) => {
        const target = show(base({ locks: [lock()], shot: { phase, seconds: 1 } }));
        expect(target.querySelector('.outline')?.classList.contains(phase)).toBe(true);
        expect(target.querySelector('.ready') !== null).toBe(phase === 'holding');
    });

    it('outlines nothing for a lock with no body, nor once the shot is away', () => {
        expect(show(base({ locks: [lock({ body: undefined })], shot: { phase: 'charging', seconds: 1 } })).querySelector('.outline')).toBeNull();
        expect(show(base({ locks: [lock()], shot: { phase: 'firing', seconds: 1 } })).querySelector('.outline')).toBeNull();
        expect(show(base({ locks: [lock()] })).querySelector('.outline')).toBeNull();
    });

    it('scans what is tracked by pid unless a shot already holds it', () => {
        const tracking = { x: 60, y: 50, off: false, pid: 9 };
        const scanned = show(base({ tracking }));
        expect(scanned.querySelectorAll('[data-pid="9"], .lockon').length).toBeGreaterThan(0);
        const held = show(base({ tracking, locks: [lock({ pid: 9 })], shot: { phase: 'charging', seconds: 1 } }));
        expect(held.querySelectorAll('.outline')).toHaveLength(1);
    });
});
