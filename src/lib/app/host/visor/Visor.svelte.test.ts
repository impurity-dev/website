import { flushSync, mount, unmount } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { Visor as Sees } from './hud';
import Visor from './Visor.svelte';

const sees = (over: Partial<Sees> = {}): Sees => ({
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
const show = (props: Record<string, unknown>) => {
    const target = document.body.appendChild(document.createElement('div'));
    const onkill = vi.fn();
    app = mount(Visor, { target, props: { sees: sees(), onkill, ...props } });
    flushSync();
    return { target, onkill };
};

afterEach(() => {
    if (app) void unmount(app);
    app = undefined;
    document.body.innerHTML = '';
    vi.useRealTimers();
});

describe('Visor', () => {
    it('is a frame to see through, hidden from a screen reader, with the signal on its meter', () => {
        const { target } = show({ signal: 70 });

        expect(target.querySelector('.visor')?.getAttribute('aria-hidden')).toBe('true');
        expect(target.querySelector('[aria-label="signal"]')?.getAttribute('aria-valuenow')).toBe('70');
        // it no longer calls itself a visor; it wears its instruments instead
        expect(target.textContent).not.toMatch(/visor/i);
        expect(target.querySelector('.radar')).not.toBeNull();
    });

    it('marks the compass about where the head points', () => {
        const { target } = show({ sees: sees({ heading: 0 }) });
        const marks = [...target.querySelectorAll('.tape span')].map((m) => m.textContent);

        expect(marks).toContain('E');
        expect(marks.length).toBeGreaterThan(3);
    });

    it('says how far the view is zoomed, in a number and a bar', () => {
        const { target } = show({ sees: sees({ zoom: 1.8 }) });
        const meter = target.querySelector('[aria-label="zoom"]')!;
        expect(meter.getAttribute('aria-valuenow')).toBe('1.8');
        expect(meter.textContent).toContain('1.8×');
        expect(target.querySelector<HTMLElement>('.zoom u')!.style.width).toBe('50%');
        expect(show({ sees: sees({ zoom: 1 }) }).target.querySelector<HTMLElement>('.zoom u')!.style.width).toBe('0%');
    });

    it('gathers the charge on the cursor through each part of the shot, and shows none when it is ready', () => {
        expect(show({}).target.querySelector('.charge')).toBeNull();
        for (const phase of ['charging', 'holding', 'firing', 'dissolving', 'recoiling', 'recharging'] as const) {
            const { target } = show({ sees: sees({ shot: { phase, seconds: 0.5 } }) });
            const charge = target.querySelector<HTMLElement>('.centre .charge');
            expect(charge?.dataset.phase, phase).toBe(phase);
            expect(charge?.style.getPropertyValue('--dur')).toBe('0.5s');
        }
    });

    it('closes a reticle on what the shot is aimed at, and points at the edge when it is off the view', () => {
        const { target } = show({
            sees: sees({
                shot: { phase: 'charging', seconds: 0.5 },
                locks: [
                    { pid: 3, x: 30, y: 40, off: false, body: { y: 46, h: 40 } },
                    { pid: 4, x: 6, y: 50, off: true, body: undefined }
                ]
            })
        });
        const aims = [...target.querySelectorAll<HTMLElement>('.lockon.attack')];

        expect(aims.map((a) => a.dataset.pid)).toEqual(['3', '4']);
        expect(aims[0].classList.contains('off')).toBe(false);
        expect(aims[1].classList.contains('off')).toBe(true);
        expect(aims[0].style.left).toBe('30%');
        // the body is outlined head to foot, and an arrow at the edge has none
        const outlines = target.querySelectorAll<HTMLElement>('.outline');
        expect(outlines).toHaveLength(1);
        expect(outlines[0].style.top).toBe('46%');
        expect(outlines[0].style.getPropertyValue('--h')).toBe('40%');
    });

    it('draws nothing round a body as it is erased: the lock stays, the outline goes once the shot fires', () => {
        const locks = [{ pid: 3, x: 30, y: 40, off: false, body: { y: 46, h: 40 } }];
        const erasing = show({ sees: sees({ shot: { phase: 'dissolving', seconds: 1.1 }, locks }) }).target;

        expect(erasing.querySelector('.lockon.attack')).not.toBeNull();
        expect(erasing.querySelector('.outline')).toBeNull();
    });

    it('draws the shot’s lock as the same box as a look, and flashes READY beside it once charged', () => {
        const locks = [{ pid: 3, x: 30, y: 40, off: false, body: { y: 46, h: 40 } }];
        const charging = show({ sees: sees({ shot: { phase: 'charging', seconds: 1 }, locks }) }).target;
        const charged = show({ sees: sees({ shot: { phase: 'holding', seconds: 0.5 }, locks }) }).target;

        expect(charging.querySelector('.lockon.attack .frame')).not.toBeNull();
        expect(charging.querySelector('.lockon.attack .c')).not.toBeNull();
        // vectors close in on it, and a bar shows how far the lock has got
        expect(charging.querySelectorAll('.lockon.attack .vec')).toHaveLength(4);
        expect(charging.querySelector('.lockon.attack [role=progressbar]')).not.toBeNull();
        expect(charging.querySelector('.ready')).toBeNull();
        expect(charged.querySelector('.lockon.attack.holding .ready')!.textContent).toBe('READY');
    });

    it('draws a cd look with the same lock-on icon as the shot and the scan, only plainer', () => {
        const look = show({ sees: sees({ lock: { x: 52, y: 44, label: 'arcade', strength: 0.6 } }) }).target;

        expect(look.querySelector('.lockon.look')!.textContent).toContain('arcade');
        expect(look.querySelectorAll('.lockon.look .frame > .c')).toHaveLength(4);
        expect(look.querySelector('.lockon.look .vec')).toBeNull();
        expect(look.querySelector('.lockon.look [role=progressbar]')).toBeNull();
    });

    it('reads the charge out under the cursor: charging, then charged, then fire', () => {
        const said = (phase: 'charging' | 'holding' | 'firing') => show({ sees: sees({ shot: { phase, seconds: 0.5 } }) }).target.querySelector('.readout b')!.textContent;

        expect([said('charging'), said('holding'), said('firing')]).toEqual(['CHARGING', 'CHARGED', 'FIRE']);
    });

    it('points at what is coming: an arrow at the edge to turn toward, a bracket on it in view', () => {
        const { target } = show({
            sees: sees({
                threats: [
                    { pid: 1, x: 40, y: 50, off: false, kind: 'attacking', seconds: 2 },
                    { pid: 2, x: 94, y: 50, off: true, kind: 'hurled', seconds: 1 }
                ]
            })
        });
        const [bracketed, arrowed] = [...target.querySelectorAll<HTMLElement>('.threat')];

        expect(bracketed.querySelector('.bracket')).not.toBeNull();
        expect(bracketed.style.getPropertyValue('--dur')).toBe('2s');
        expect(arrowed.querySelector('.arrow')).not.toBeNull();
        expect(arrowed.classList.contains('hurled')).toBe(true);
        expect(arrowed.style.getPropertyValue('--toward')).toBe('0deg');
    });

    it('shows time dragging, and the time left of an open event', () => {
        const { target } = show({ slowed: true, clock: { left: 4, seconds: 10 } });

        expect(target.querySelector('.slow.on')).not.toBeNull();
        expect(target.textContent).toContain('T-');
    });

    it('pulses red at the edges as signal falls, and flashes when it is hit', () => {
        vi.useFakeTimers();
        const target = document.body.appendChild(document.createElement('div'));
        let signal = $state(100);
        app = mount(Visor, {
            target,
            props: {
                sees: sees(),
                onkill: vi.fn(),
                get signal() {
                    return signal;
                }
            }
        });
        flushSync();
        expect(target.querySelector('.danger.on')).toBeNull();
        signal = 20;
        flushSync();

        expect(target.querySelector('.danger.on')).not.toBeNull();
        expect(target.querySelector('.hit.on')).not.toBeNull();
        vi.advanceTimersByTime(500);
        flushSync();
        expect(target.querySelector('.hit.on')).toBeNull();
    });

    it('shows what is being looked at, the ways on offer, the shots and the processes, and a tap kills one', () => {
        const aim = { x: 30, y: 40, label: 'left', held: 0.5, off: false, tones: ['#f00', '#0f0'] };
        const far = { x: 3, y: 50, label: 'right', held: 0, off: true, tones: [] };
        const { target, onkill } = show({
            sees: sees({
                lock: { x: 52, y: 44, label: 'experience', strength: 0.8 },
                aims: [aim, far],
                tags: [
                    { x: 30, y: 38, pid: 4021, off: false },
                    { x: 97, y: 52, pid: 4107, off: true }
                ],
                beams: [
                    { x: 50, y: 50, from: [10, 90], id: 1, pulse: false },
                    { x: 50, y: 50, from: [10, 90], id: 2, pulse: true }
                ]
            })
        });

        expect(target.textContent).toContain('experience');
        // a lone shot is a beam; a sweep is a pulse of rings from the glove
        expect(target.querySelectorAll('.shot')).toHaveLength(1);
        expect(target.querySelectorAll('.pulse i')).toHaveLength(2);
        expect(target.querySelectorAll('.aim')).toHaveLength(2);
        expect(target.querySelector('.aim.faded')).not.toBeNull();
        expect(target.querySelector('.aim.split')).not.toBeNull();
        target.querySelector<HTMLButtonElement>('button[aria-label="kill process 4021"]')!.click();

        expect(onkill).toHaveBeenCalledWith(4021);
        expect(target.querySelector('.tag.east')).not.toBeNull();
    });

    it('has no studs on its edges, and a menu button set into its corner that pulls the arm up', () => {
        const none = show({}).target;
        expect(none.querySelector('.rivet')).toBeNull();
        expect(none.querySelector('button.menu')).toBeNull();
        expect(none.querySelectorAll('.corner')).toHaveLength(3);

        const onmenu = vi.fn();
        const { target } = show({ onmenu });
        const button = target.querySelector<HTMLButtonElement>('button.menu')!;
        button.click();

        expect(onmenu).toHaveBeenCalledTimes(1);
        // the button takes the corner the bracket had
        expect(target.querySelectorAll('.corner')).toHaveLength(2);
        expect(show({ onmenu, menuUp: true }).target.querySelector('button.menu')!.getAttribute('aria-pressed')).toBe('true');
    });

    it('shows what is near on the radar, each dot where it is and in its own kind', () => {
        const radar = [
            { x: 0, y: 0.5, kind: 'enemy' as const, far: false },
            { x: -0.4, y: -0.2, kind: 'scan' as const, far: false },
            { x: 1, y: 0, kind: 'npc' as const, far: true }
        ];
        const dots = [...show({ sees: sees({ radar }) }).target.querySelectorAll<HTMLElement>('.radar b')];

        expect(dots.map((d) => d.classList.contains('far') + ':' + ['enemy', 'scan', 'npc'].find((k) => d.classList.contains(k)))).toEqual([
            'false:enemy',
            'false:scan',
            'true:npc'
        ]);
        expect(dots[0].style.top).toBe('27%');
        expect(parseFloat(dots[1].style.left)).toBeCloseTo(31.6, 1);
    });

    it('scans and locks on a process coming at you as on the alleys’ man, steady, and a shot at it turns that same lock', () => {
        vi.useFakeTimers();
        const tracking = { x: 40, y: 40, off: false, pid: 4021 };
        let now = $state(sees({ tracking }));
        const target = document.body.appendChild(document.createElement('div'));
        app = mount(Visor, {
            target,
            props: {
                get sees() {
                    return now;
                },
                onkill: vi.fn()
            }
        });
        flushSync();
        const scanned = target.querySelectorAll<HTMLElement>('.lockon[data-pid="4021"]');
        expect(scanned).toHaveLength(1);
        expect(scanned[0].classList.contains('scan')).toBe(true);
        expect(scanned[0].classList.contains('hostile')).toBe(true);
        expect(target.textContent).not.toContain('LOCK?');
        now = sees({ tracking, shot: { phase: 'charging', seconds: 1.2 }, locks: [{ x: 41, y: 40, off: false, pid: 4021, body: undefined }] });
        flushSync();
        const shot = target.querySelectorAll<HTMLElement>('.lockon[data-pid="4021"]');

        expect(shot).toHaveLength(1);
        expect(shot[0]).toBe(scanned[0]);
        expect(shot[0].classList.contains('attack')).toBe(true);
        expect(shot[0].classList.contains('charging')).toBe(true);
    });

    it('says null target once the scan has found nothing', () => {
        const scan = (status?: 'null') => show({ sees: sees({ tracking: { x: 40, y: 40, off: false, status } }) }).target;

        expect(scan().querySelector('.lockon.scan.null')).toBeNull();
        expect(scan().textContent).toContain('SCAN');
        expect(scan('null').querySelector('.lockon.scan.null .nothing')!.textContent).toBe('NULL TARGET');
    });

    it('keeps the visor’s own colour whatever the danger, and puts the cursor where it is told', () => {
        const { target } = show({ sees: sees({ cursor: { x: 62.5, y: 41 } }) });
        const centre = target.querySelector<HTMLElement>('.centre')!;

        expect(target.querySelector<HTMLElement>('.visor')!.style.getPropertyValue('--visor')).toBe('');
        expect([centre.style.left, centre.style.top]).toEqual(['62.5%', '41%']);
    });

    it('morphs the whole visor to what it is in: calm, wary as it is watched, scanning, and in a fight', () => {
        const mode = (over: Partial<Sees>, watched = 0) =>
            show({ sees: sees(over), watched })
                .target.querySelector('.visor')!
                .getAttribute('data-mode');
        const alert = { id: 1, kind: 'warning' as const, level: 1, at: undefined };

        expect([mode({}), mode({}, 2), mode({ tracking: { x: 40, y: 40, off: false } }), mode({ shot: { phase: 'charging', seconds: 1 } }), mode({ alerts: [alert] })]).toEqual([
            'calm',
            'wary',
            'scan',
            'combat',
            'combat'
        ]);
    });

    it('slides the ladders’ rungs with the head’s pitch, an arrow fixed at the level', () => {
        const rung = (pitch: number) => [...show({ sees: sees({ pitch }) }).target.querySelectorAll<HTMLElement>('.ladder.l .rungs em')].map((e) => e.style.top);
        const level = rung(0);
        const up = rung(7);

        expect(level).not.toEqual(up);
        expect(show({ sees: sees() }).target.querySelectorAll('.ladder .pointer')).toHaveLength(2);
    });

    it('flashes a warning with an arrow toward it, a hit red, and tears when it glitches', () => {
        const alert = (kind: 'warning' | 'hit' | 'glitch', at?: { x: number; y: number; off: boolean }) => ({ id: 1, kind, level: 1, at });
        const warned = show({ sees: sees({ alerts: [alert('warning', { x: 94, y: 50, off: true })] }) }).target;
        const hit = show({ sees: sees({ alerts: [alert('hit')] }) }).target;
        const glitching = show({ sees: sees({ glitch: 0.8, tracking: { x: 40, y: 40, off: false } }) }).target;

        expect(warned.querySelector('.alert.warning .plate')!.textContent).toContain('WARNING');
        // drawn in vector as the visor is: two rules, outlined chevrons down the sides
        expect(warned.querySelectorAll('.alert .rule')).toHaveLength(2);
        expect(warned.querySelectorAll('.alert .side .chev')).toHaveLength(6);
        // the whole visor takes the alarm's colour: amber for a warning, red for danger and a hit
        expect(warned.querySelector('.visor')!.getAttribute('data-alarm')).toBe('warning');
        expect(hit.querySelector('.visor')!.getAttribute('data-alarm')).toBe('danger');
        expect(warned.querySelector('.arrow.off')).not.toBeNull();
        expect(hit.querySelector('.alert.impact .plate')!.textContent).toContain('IMPACT');
        expect(hit.querySelector('.visor.jolt')).not.toBeNull();
        expect(glitching.querySelector('.glitch')).not.toBeNull();
        // locked on something after you: the frame flashes danger for as long as it holds
        expect(glitching.querySelector('.alert.danger .plate')!.textContent).toContain('DANGER');
        expect(glitching.querySelector('.visor.haywire')).not.toBeNull();
        // the lock it cannot take is never the red of an enemy's
        expect(glitching.querySelector('[data-tracking]')).not.toBeNull();
        expect(glitching.querySelector('.lockon.scan')).not.toBeNull();
        // once locked the scan becomes a turning crosshair
        expect(glitching.querySelectorAll('.lockon.scan .cross i')).toHaveLength(3);
        expect(glitching.querySelector('.lockon.attack')).toBeNull();
    });

    it('is red through the chase, danger and warning flashing in turn (owner, 2026-12-28)', () => {
        vi.useFakeTimers();
        const { target } = show({ sees: sees({ chased: true }) });

        expect(target.querySelector('.visor')?.getAttribute('data-alarm')).toBe('danger');
        expect(target.querySelector('.visor')?.getAttribute('data-mode')).toBe('combat');
        expect(target.querySelector('.alert.danger b')?.textContent).toContain('DANGER');
        vi.advanceTimersByTime(750);
        flushSync();
        expect(target.querySelector('.alert.warning b')?.textContent).toContain('WARNING');
        vi.advanceTimersByTime(700);
        flushSync();
        expect(target.querySelector('.alert.danger b')?.textContent).toContain('DANGER');
    });

    it('is not red or alarmed when no chase is on', () => {
        const { target } = show({ sees: sees({ chased: false }) });

        expect(target.querySelector('.visor')?.getAttribute('data-alarm')).toBeNull();
        expect(target.querySelector('.alert')).toBeNull();
    });
});
