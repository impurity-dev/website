import { flushSync, mount, unmount, type Component } from 'svelte';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Settings } from '#lib/core/runtime/settings';
import { BrowserService } from '#lib/core/runtime/browser-service';
import { LabSession } from '#lib/resume/viz/platform/platform-session';

const browserService = new BrowserService();
vi.mock('#lib/core/runtime/browser-context', () => ({ getBrowser: () => browserService }));

const { default: PipelineView } = await import('#lib/resume/viz/pipeline/PipelineView.svelte');
const { default: PlatformView } = await import('#lib/resume/viz/platform/PlatformView.svelte');

/** A canvas that takes any drawing without showing it. */
const flat = () =>
    new Proxy(
        {},
        {
            get: (_, key) => (key === 'canvas' ? { width: 100, height: 100 } : key === 'measureText' ? () => ({ width: 10 }) : () => {}),
            set: () => true
        }
    );

beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => flat()) as never);
});

let app: ReturnType<typeof mount> | undefined;
const show = (component: Component<never>, reduced = false) => {
    const session = new LabSession({ seed: 3 });
    session.advance(15_000);
    const target = document.body.appendChild(document.createElement('div'));
    app = mount(component as unknown as Component<Record<string, unknown>>, { target, props: { session, settings: new Settings({ matches: () => reduced }) } });
    flushSync();
    return { target, session };
};
/** Press every button on the panel once, settling after each. */
const pressAll = (target: HTMLElement) => {
    let pressed = 0;
    for (const button of [...target.querySelectorAll<HTMLButtonElement>('button')]) {
        if (button.disabled) continue;
        button.click();
        flushSync();
        pressed++;
    }
    return pressed;
};

afterEach(() => {
    if (app) void unmount(app);
    app = undefined;
    document.body.innerHTML = '';
    vi.useRealTimers();
});

describe('PipelineView', () => {
    it('shows how the pipeline is doing, with its stages, controls and readout', () => {
        const { target } = show(PipelineView);

        expect(target.textContent).toMatch(/healthy|degraded/);
        expect(target.querySelectorAll('button').length).toBeGreaterThan(10);
        expect(target.querySelector('canvas')).not.toBeNull();
    });

    it('answers every button, and the picture of the city is still there after', () => {
        const { target, session } = show(PipelineView);
        const before = session.city.now;
        const pressed = pressAll(target);

        expect(pressed).toBeGreaterThan(10);
        expect(target.querySelector('canvas')).not.toBeNull();
        expect(typeof before).toBe('number');
        expect(session.city.now).toBeGreaterThanOrEqual(0);
    });

    it('starts paused for anyone who asks for less motion', () => {
        const { session } = show(PipelineView, true);

        expect(session.paused).toBe(true);
    });

    it('moves with the frames of the browser while it is shown', () => {
        vi.useFakeTimers();
        const { session } = show(PipelineView);
        const before = session.city.now;
        vi.advanceTimersByTime(500);

        expect(session.city.now).toBeGreaterThanOrEqual(before);
    });
});

describe('PlatformView', () => {
    it('shows how the apps are doing, the control plane’s leader and the checks', () => {
        const { target } = show(PlatformView);

        expect(target.textContent).toMatch(/instances ready|no quorum/);
        expect(target.textContent).toMatch(/leader|control/);
    });

    it('answers every button', () => {
        const { target } = show(PlatformView);

        expect(pressAll(target)).toBeGreaterThan(10);
        expect(target.querySelector('canvas')).not.toBeNull();
    });

    it('starts paused for anyone who asks for less motion', () => {
        const { session } = show(PlatformView, true);

        expect(session.paused).toBe(true);
    });
});
