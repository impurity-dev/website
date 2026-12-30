import { BrowserService } from './browser-service';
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
        const browserService = new BrowserService({ target: {} as Window });
        expect(new Settings({ matches: browserService.matches }).reducedMotion).toBe(false);
    });
    it.each([true, false])('follows the browser service (%s)', (matches) => {
        const browserService = new BrowserService({
            target: { matchMedia: () => ({ matches }) } as unknown as Window
        });
        expect(new Settings({ matches: browserService.matches }).reducedMotion).toBe(matches);
    });
});
