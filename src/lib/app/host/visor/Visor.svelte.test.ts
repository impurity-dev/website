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
        expect(target.textContent).toContain('VISOR');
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

    it('rides an arrow up and down the tick ladders as the head tips: level in the middle, up above it, down below', () => {
        const top = (pitch: number) => [...show({ sees: sees({ pitch }) }).target.querySelectorAll<HTMLElement>('.ladder .pointer')].map((p) => parseFloat(p.style.top));
        const [level, up, down] = [top(0), top(30), top(-30)];
        expect(level).toEqual([50, 50]);
        expect(up[0]).toBeLessThan(50);
        expect(down[0]).toBeGreaterThan(50);
        // both ladders alike, and it stops at the ends
        expect(up[0]).toBe(up[1]);
        expect(top(90)[0]).toBe(10);
        expect(top(-90)[0]).toBe(90);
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
                beams: [{ x: 50, y: 50, from: [10, 90], id: 1 }]
            })
        });

        expect(target.textContent).toContain('experience');
        expect(target.querySelectorAll('.aim')).toHaveLength(2);
        expect(target.querySelector('.aim.faded')).not.toBeNull();
        expect(target.querySelector('.aim.split')).not.toBeNull();
        target.querySelector<HTMLButtonElement>('button[aria-label="kill process 4021"]')!.click();

        expect(onkill).toHaveBeenCalledWith(4021);
        expect(target.querySelector('.tag.east')).not.toBeNull();
    });
});
