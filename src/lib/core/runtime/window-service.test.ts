import { describe, expect, it, vi } from 'vitest';
import { WindowService } from './window-service';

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

describe('WindowService frames and sound', () => {
    it('runs at the next frame and calls it off', () => {
        const target = fake({ requestAnimationFrame: vi.fn(() => 7), cancelAnimationFrame: vi.fn() });
        const run = vi.fn();
        const cancel = new WindowService({ target }).nextFrame(run);
        expect(target.requestAnimationFrame).toHaveBeenCalledWith(run);
        cancel();
        expect(target.cancelAnimationFrame).toHaveBeenCalledWith(7);
    });

    it('makes an audio context where the page has sound, and none where it has not', () => {
        const Context = vi.fn();
        const sound = new WindowService({ target: fake({ AudioContext: Context } as unknown as Partial<Window>) });
        expect(sound.audioContext()).toBeInstanceOf(Context);
        expect(new WindowService({ target: fake() }).audioContext()).toBeUndefined();
    });

    it('does nothing of the kind on the server', () => {
        const server = new WindowService({ target: undefined });
        const cancel = server.nextFrame(() => {});
        expect(() => cancel()).not.toThrow();
    });
});

describe('WindowService', () => {
    it('speaks for the window it is given', () => {
        const target = fake();
        const service = new WindowService({ target });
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

    it('leaves a value on the window for tests, and lets go of a listener', () => {
        const target = fake();
        const service = new WindowService({ target });
        const handler = vi.fn();
        const off = service.listen('resize', handler, true);
        expect(target.addEventListener).toHaveBeenCalledWith('resize', handler, true);
        off();
        expect(target.removeEventListener).toHaveBeenCalledWith('resize', handler, true);
        service.expose('__destinations', []);
        expect(target.__destinations).toEqual([]);
    });

    it('answers quietly with no window, and with blocked storage', () => {
        const none = new WindowService({ target: undefined });
        vi.stubGlobal('window', undefined);
        const server = new WindowService();
        expect(server.size).toEqual({ width: 0, height: 0 });
        expect(server.pixelRatio).toBe(1);
        expect(server.matches('(a)')).toBe(false);
        const kept = server.storage('session');
        kept.setItem('a', '1');
        expect(server.storage('session').getItem('a')).toBe('1');
        expect(() => (server.open('/x'), server.print(), server.listen('resize', () => {})())).not.toThrow();
        const blocked = fake();
        Object.defineProperty(blocked, 'sessionStorage', {
            get: () => {
                throw new Error('blocked');
            }
        });
        expect(new WindowService({ target: blocked }).storage('session').getItem('a')).toBeNull();
        expect(none).toBeDefined();
    });
});
