import { WindowService } from './window-service';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { Settings } from './settings';

describe('Settings', () => {
    afterEach(() => vi.unstubAllGlobals());

    it('asks the query it was given for reduced motion', () => {
        const asked: string[] = [];
        const settings = new Settings({ matches: (q) => (asked.push(q), true) });
        expect(settings.reducedMotion).toBe(true);
        expect(asked).toEqual(['(prefers-reduced-motion: reduce)']);
    });
    it('is false in a browser with no matchMedia', () => {
        const windowService = new WindowService({ target: {} as Window });
        expect(new Settings({ matches: windowService.matches }).reducedMotion).toBe(false);
    });
    it.each([true, false])('follows the window service (%s)', (matches) => {
        const windowService = new WindowService({
            target: { matchMedia: () => ({ matches }) } as unknown as Window
        });
        expect(new Settings({ matches: windowService.matches }).reducedMotion).toBe(matches);
    });
});
