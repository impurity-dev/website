import { beforeEach, describe, expect, it, vi } from 'vitest';
import { flatContext, screens } from '#lib/_test/mount';
import { Settings } from '#lib/core/runtime/settings';
import { BrowserService } from '#lib/core/runtime/browser-service';

const browserService = new BrowserService();
vi.mock('#lib/core/runtime/browser-context', () => ({ getBrowser: () => browserService }));
const { default: Dive } = await import('./Dive.svelte');

const { show, clear } = screens();
const settings = (reduced = false) => new Settings({ matches: () => reduced });

beforeEach(() => {
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockImplementation((() => flatContext()) as never);
    vi.useFakeTimers();
});

const dive = (reduced = false, from?: { x: number; y: number; width: number; height: number }) => {
    const [onwarp, ondone] = [vi.fn(), vi.fn()];
    const target = show(Dive, { settings: settings(reduced), from, onwarp, ondone });
    return { target, onwarp, ondone };
};

describe('Dive', () => {
    it('is a canvas hidden from a screen reader, with a line that says what is happening', () => {
        const { target } = dive();

        expect(target.querySelector('canvas')!.getAttribute('aria-hidden')).toBe('true');
        expect(target.querySelector('[role="status"]')!.textContent).toContain('uplink');
    });

    it('opens the world to let in once the squares give way, and says it is done when it has thinned away', () => {
        const { onwarp, ondone } = dive(false, { x: 10, y: 10, width: 200, height: 100 });
        vi.advanceTimersByTime(1000);
        expect(onwarp).not.toHaveBeenCalled();
        vi.advanceTimersByTime(2500);
        expect(onwarp).toHaveBeenCalledOnce();
        expect(ondone).not.toHaveBeenCalled();
        vi.advanceTimersByTime(8000);

        expect(ondone).toHaveBeenCalledOnce();
    });

    it('under reduced motion lets the world in at once, with only a white, then is done', () => {
        const { onwarp, ondone } = dive(true);
        vi.advanceTimersByTime(50);
        expect(onwarp).toHaveBeenCalledOnce();
        vi.advanceTimersByTime(3000);

        expect(ondone).toHaveBeenCalledOnce();
    });

    it('stops drawing when taken down', () => {
        const { ondone } = dive();
        vi.advanceTimersByTime(100);
        clear();
        vi.advanceTimersByTime(20_000);

        expect(ondone).not.toHaveBeenCalled();
    });
});
