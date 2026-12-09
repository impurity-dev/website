import { describe, expect, it } from 'vitest';
import { hackSearch } from './hack-url';

describe('the hack address', () => {
	it('is bare on the chooser', () => {
		expect(hackSearch('chooser', undefined)).toBe('');
	});
	it('names the app while it boots and scans', () => {
		expect(hackSearch('boot', undefined)).toBe('?hack=boot');
		expect(hackSearch('scan', 'explore')).toBe('?hack=scan');
	});
	it('names the scene once in the world', () => {
		expect(hackSearch('world', 'opening')).toBe('?hack=world.opening');
		expect(hackSearch('world', undefined)).toBe('?hack=world');
	});
});
