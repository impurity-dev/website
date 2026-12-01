import { describe, expect, it } from 'vitest';
import { BOOT_SCRIPT } from './boot-script';

describe('the boot sequence', () => {
	it('tells its story in about ten seconds', () => {
		const typed = BOOT_SCRIPT.reduce((ms, l) => ms + l.text.length * l.speed + l.hold, 0);
		expect(typed).toBeGreaterThan(5000);
		expect(typed).toBeLessThan(11_000);
	});

	it('starts routine and ends by demanding identity', () => {
		expect(BOOT_SCRIPT[0].tone).toBe('info');
		expect(BOOT_SCRIPT.at(-1)!.text).toContain('identity required');
	});
});
