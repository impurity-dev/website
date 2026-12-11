import { describe, expect, it } from 'vitest';
import { hackAddress } from './hack-url';

describe('the hack address', () => {
	it('is the bare page on the chooser', () => {
		expect(hackAddress('chooser', undefined)).toEqual({ path: '/', search: '' });
	});
	it('is /hack with the state while it boots and scans', () => {
		expect(hackAddress('boot', undefined)).toEqual({ path: '/hack', search: '?state=boot' });
		expect(hackAddress('scan', 'explore')).toEqual({ path: '/hack', search: '?state=scan' });
	});
	it('names the scene once in the world', () => {
		expect(hackAddress('world', 'opening')).toEqual({
			path: '/hack',
			search: '?state=world.opening'
		});
		expect(hackAddress('world', undefined)).toEqual({ path: '/hack', search: '?state=world' });
	});
});
