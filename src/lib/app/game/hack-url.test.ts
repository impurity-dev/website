import { describe, expect, it } from 'vitest';
import { hackAddress, readHackState } from './hack-url';

describe('the hack address', () => {
    it('is the bare page on the chooser', () => {
        expect(hackAddress('chooser', undefined)).toEqual({ path: '/', search: '', route: '/' });
    });
    it('is /hack with the state while it boots and scans', () => {
        expect(hackAddress('boot', undefined)).toEqual({
            path: '/hack',
            search: '?state=app:boot',
            route: '/hack?state=app:boot'
        });
        expect(hackAddress('scan', 'explore')).toEqual({
            path: '/hack',
            search: '?state=app:scan',
            route: '/hack?state=app:scan'
        });
    });
    it('keeps the address at the root while the chooser loads, and says scan through the wait for the world', () => {
        expect(hackAddress('loading', undefined).route).toBe('/');
        expect(hackAddress('loadingScan', undefined).route).toBe('/hack?state=app:scan');
    });
    it('names the stage once in the world', () => {
        expect(hackAddress('world', 'opening')).toEqual({
            path: '/hack',
            search: '?state=app:world:stages:opening',
            route: '/hack?state=app:world:stages:opening'
        });
        expect(hackAddress('world', undefined)).toEqual({
            path: '/hack',
            search: '?state=app:world',
            route: '/hack?state=app:world'
        });
    });
    it('reads a path, and the old short form for one more release', () => {
        expect(readHackState('app:world:stages:explore')).toBe('app:world:stages:explore');
        expect(readHackState('world.explore')).toBe('app:world:stages:explore');
        expect(readHackState('boot')).toBe('app:boot');
        expect(readHackState('app:world:stages')).toBeUndefined();
        expect(readHackState(null)).toBeUndefined();
    });
});
