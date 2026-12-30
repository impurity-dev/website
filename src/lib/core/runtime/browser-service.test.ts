import { describe, expect, it, vi } from 'vitest';
import { BrowserService } from './browser-service';

const fake = (extra: Partial<Window> = {}) =>
    ({
        innerWidth: 800,
        innerHeight: 600,
        devicePixelRatio: 2,
        location: { pathname: '/hack', search: '?a=1' },
        addEventListener: vi.fn(),
        removeEventListener: vi.fn(),
        open: vi.fn(),
        print: vi.fn(),
        matchMedia: (q: string) => ({ matches: q === '(pointer: fine)' }),
        localStorage: { getItem: vi.fn(), setItem: vi.fn() },
        ...extra
    }) as unknown as Window;

/** A window that can be told things: real listeners, a page in the foreground. */
const live = (readyState = 'loading') => {
    const target = new EventTarget() as unknown as Window & { document: { hidden: boolean; readyState: string } };
    const page = Object.assign(new EventTarget(), { hidden: false, readyState });
    Object.assign(target, { innerWidth: 800, innerHeight: 600, document: page });
    return { target, page };
};

describe('BrowserService announcing what happens', () => {
    const heard = (service: BrowserService) => {
        const seen: [string, unknown][] = [];
        for (const name of ['browser.resized', 'browser.hidden', 'browser.shown', 'browser.key', 'browser.pointer', 'browser.loaded'] as const)
            service.events.on(name, (payload) => seen.push([name, payload]));
        return seen;
    };

    it('says the page was resized, with its new size', () => {
        const { target } = live();
        const service = new BrowserService({ target });
        const seen = heard(service);
        service.start();
        Object.assign(target, { innerWidth: 400, innerHeight: 300 });
        target.dispatchEvent(new Event('resize'));
        expect(seen).toEqual([['browser.resized', { width: 400, height: 300 }]]);
    });

    it('says a key and a pointer went down, and whether the key was for a text field', () => {
        const { target } = live();
        const service = new BrowserService({ target });
        const seen = heard(service);
        service.start();
        target.dispatchEvent(Object.assign(new Event('keydown'), { key: 'a', repeat: false }));
        target.dispatchEvent(new Event('pointerdown'));
        expect(seen).toEqual([
            ['browser.key', { key: 'a', repeat: false, typing: false }],
            ['browser.pointer', {}]
        ]);
    });

    it('says the page went to the background and came back', () => {
        const { target, page } = live();
        const service = new BrowserService({ target });
        const seen = heard(service);
        service.start();
        page.hidden = true;
        page.dispatchEvent(new Event('visibilitychange'));
        page.hidden = false;
        page.dispatchEvent(new Event('visibilitychange'));
        expect(seen).toEqual([
            ['browser.hidden', {}],
            ['browser.shown', {}]
        ]);
    });

    it('says the page loaded: when it does, or at once if it already had', () => {
        const coming = live();
        const waiting = new BrowserService({ target: coming.target });
        const seen = heard(waiting);
        waiting.start();
        expect(seen).toEqual([]);
        coming.target.dispatchEvent(new Event('load'));
        expect(seen).toEqual([['browser.loaded', {}]]);
        const there = new BrowserService({ target: live('complete').target });
        const early = heard(there);
        there.events.on('browser.loaded', () => early.push(['late', {}]));
        there.start();
        expect(early.map(([name]) => name)).toEqual(['browser.loaded', 'late']);
    });

    it('starts once, and says nothing after it is stopped or on a server', () => {
        const { target } = live();
        const service = new BrowserService({ target });
        const seen = heard(service);
        const stop = service.start();
        expect(service.start()).toBe(stop);
        stop();
        target.dispatchEvent(new Event('pointerdown'));
        expect(seen).toEqual([]);
        const server = new BrowserService({ target: undefined });
        vi.stubGlobal('window', undefined);
        const quiet = heard(new BrowserService());
        expect(() => server.start()()).not.toThrow();
        expect(quiet).toEqual([]);
    });
});

describe('BrowserService frames and sound', () => {
    it('runs at the next frame and calls it off', () => {
        const target = fake({ requestAnimationFrame: vi.fn(() => 7), cancelAnimationFrame: vi.fn() });
        const run = vi.fn();
        const cancel = new BrowserService({ target }).nextFrame(run);
        expect(target.requestAnimationFrame).toHaveBeenCalledWith(run);
        cancel();
        expect(target.cancelAnimationFrame).toHaveBeenCalledWith(7);
    });

    it('makes an audio context where the page has sound, and none where it has not', () => {
        const Context = vi.fn();
        const sound = new BrowserService({ target: fake({ AudioContext: Context } as unknown as Partial<Window>) });
        expect(sound.audioContext()).toBeInstanceOf(Context);
        expect(new BrowserService({ target: fake() }).audioContext()).toBeUndefined();
    });

    it('does nothing of the kind on the server', () => {
        const server = new BrowserService({ target: undefined });
        const cancel = server.nextFrame(() => {});
        expect(() => cancel()).not.toThrow();
    });
});

describe('BrowserService', () => {
    it('speaks for the window it is given', () => {
        const target = fake();
        const service = new BrowserService({ target });
        expect(service.size).toEqual({ width: 800, height: 600 });
        expect(service.pixelRatio).toBe(2);
        expect(service.location).toEqual({ pathname: '/hack', search: '?a=1' });
        expect(service.matches('(pointer: fine)')).toBe(true);
        expect(service.matches('(hover: none)')).toBe(false);
        service.open('/x');
        expect(target.open).toHaveBeenCalledWith('/x', '_blank', 'noopener,noreferrer');
        service.print();
        expect(target.print).toHaveBeenCalled();
        expect(service.storage('local')).toBe(target.localStorage);
    });

    it('leaves a value on the window for tests', () => {
        const target = fake();
        const service = new BrowserService({ target });
        service.expose('__destinations', []);
        expect(target.__destinations).toEqual([]);
    });

    it('answers quietly with no window, and with blocked storage', () => {
        const none = new BrowserService({ target: undefined });
        vi.stubGlobal('window', undefined);
        const server = new BrowserService();
        expect(server.size).toEqual({ width: 0, height: 0 });
        expect(server.pixelRatio).toBe(1);
        expect(server.matches('(a)')).toBe(false);
        const kept = server.storage('session');
        kept.setItem('a', '1');
        expect(server.storage('session').getItem('a')).toBe('1');
        expect(() => (server.open('/x'), server.print(), server.start()())).not.toThrow();
        const blocked = fake();
        Object.defineProperty(blocked, 'sessionStorage', {
            get: () => {
                throw new Error('blocked');
            }
        });
        expect(new BrowserService({ target: blocked }).storage('session').getItem('a')).toBeNull();
        expect(none).toBeDefined();
    });
});
