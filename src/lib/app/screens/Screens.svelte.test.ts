import { createRawSnippet, flushSync, mount, unmount, type Component } from 'svelte';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { FramePerf, PerfReport } from '#lib/engine/perf/frame-perf';
import PerfOverlay from '#lib/app/host/PerfOverlay.svelte';
import Interactive from './Interactive.svelte';
import Menu from './Menu.svelte';

let apps: ReturnType<typeof mount>[] = [];
const show = (component: Component<never>, props: Record<string, unknown>) => {
    const target = document.body.appendChild(document.createElement('div'));
    apps.push(mount(component as unknown as Component<Record<string, unknown>>, { target, props }));
    flushSync();
    return target;
};
const slot = (text: string) => createRawSnippet(() => ({ render: () => `<p>${text}</p>` }));

afterEach(() => {
    apps.forEach((a) => void unmount(a));
    apps = [];
    document.body.innerHTML = '';
    vi.useRealTimers();
});

describe('Menu', () => {
    const props = (extra: Record<string, unknown> = {}) => ({ volume: 0.5, muted: false, onvolume: vi.fn(), ...extra });

    it('is one button, and opens to the volume and the way out to the plain résumé', () => {
        const target = show(Menu, props());
        expect(target.querySelector('.panel')).toBeNull();
        target.querySelector('button')!.click();
        flushSync();

        expect(target.querySelector('.panel')).not.toBeNull();
        expect(target.textContent).toContain('sound 50%');
        expect(target.querySelector('a')?.getAttribute('href')).toContain('/resume');
    });

    it('shows the sound as off when muted, and tells of a change of volume', () => {
        const p = props({ muted: true });
        const target = show(Menu, p);
        target.querySelector('button')!.click();
        flushSync();
        expect(target.textContent).toContain('sound off');
        const range = target.querySelector<HTMLInputElement>('input[type="range"]')!;
        range.value = '30';
        range.dispatchEvent(new Event('input', { bubbles: true }));

        expect(p.onvolume).toHaveBeenCalledWith(0.3);
    });

    it('folds away on Escape and on a press elsewhere, and keeps the state map within reach', () => {
        const onmap = vi.fn();
        const target = show(Menu, props({ onmap }));
        target.querySelector('button')!.click();
        flushSync();
        [...target.querySelectorAll('button')].find((b) => b.textContent === 'State map')!.click();
        flushSync();
        expect(onmap).toHaveBeenCalledOnce();
        expect(target.querySelector('.panel')).toBeNull();
        target.querySelector('button')!.click();
        flushSync();
        window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }));
        flushSync();
        expect(target.querySelector('.panel')).toBeNull();
        target.querySelector('button')!.click();
        flushSync();
        document.body.dispatchEvent(new Event('pointerdown', { bubbles: true }));
        window.dispatchEvent(new Event('pointerdown'));
        flushSync();

        expect(target.querySelector('button')?.getAttribute('aria-expanded')).toBe('false');
    });
});

describe('Interactive', () => {
    it('holds the world and the terminal docked over its bottom edge, and slides the terminal away for a cinematic', () => {
        const target = show(Interactive, { viewport: slot('world'), terminal: slot('shell') });

        expect(target.textContent).toContain('world');
        expect(target.textContent).toContain('shell');
        expect(target.querySelector('.hidden-away')).toBeNull();
        const away = show(Interactive, { viewport: slot('w'), terminal: slot('t'), terminalHidden: true });
        expect(away.querySelector('.hidden-away')).not.toBeNull();
    });
});

describe('PerfOverlay', () => {
    const report = (over: Partial<PerfReport> = {}): PerfReport => ({
        on: true,
        supported: true,
        fps: 59.6,
        frame: { mean: 16.4, p95: 20, max: 33 },
        gpu: { mean: 4, p95: 6, max: 9 },
        tasks: [{ name: 'shade', ms: 1.5 }],
        sections: [{ name: 'update', ms: 0.7 }],
        drawCalls: 123,
        pixels: [1600, 900],
        knobs: [{ name: 'bloom', off: false }],
        ...over
    });
    const perf = (r: PerfReport) => ({ report: vi.fn(() => r), flip: vi.fn() }) as unknown as FramePerf & { flip: ReturnType<typeof vi.fn> };

    it('shows the frame rate, size and cost by part', () => {
        const target = show(PerfOverlay, { perf: perf(report()) });

        expect(target.textContent).toContain('60 fps');
        expect(target.textContent).toContain('1600×900');
        expect(target.textContent).toContain('gpu shade');
        expect(target.textContent).toContain('cpu update');
    });

    it('says so when the device has no GPU timers', () => {
        const target = show(PerfOverlay, { perf: perf(report({ supported: false })) });

        expect(target.textContent).toContain('no GPU timers');
    });

    it('switches a part off to see what it cost, and reads again twice a second', () => {
        vi.useFakeTimers();
        const p = perf(report());
        const target = show(PerfOverlay, { perf: p });
        target.querySelector<HTMLButtonElement>('.knobs button')!.click();
        vi.advanceTimersByTime(1000);

        expect(p.flip).toHaveBeenCalledWith('bloom');
        expect(vi.mocked(p.report).mock.calls.length).toBeGreaterThanOrEqual(3);
    });

    it('says a part is off when it is, and shows no parts when there are none', () => {
        const target = show(PerfOverlay, { perf: perf(report({ knobs: [{ name: 'bloom', off: true }], tasks: [], sections: [] })) });

        expect(target.querySelector('.knobs button')?.textContent).toContain('OFF');
        expect(target.textContent).not.toContain('cpu ');
    });
});
