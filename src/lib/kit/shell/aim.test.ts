import { describe, expect, it } from 'vitest';
import { DESTINATIONS, HUB_ID } from '$lib/content/locations';
import { aimFor } from './aim';

describe('aimFor', () => {
	it('reaches for a destination as soon as its name is unmistakable, more surely as you go', () => {
		const first = aimFor('cd s', HUB_ID)!;
		const more = aimFor('cd ski', HUB_ID)!;
		expect(first.to).toBe('skills');
		expect(more.strength).toBeGreaterThan(first.strength);
		expect(aimFor('cd skills', HUB_ID)).toEqual({ to: 'skills', strength: 1 });
	});

	it('reads every spelling cd accepts', () => {
		for (const line of ['cd /about', 'cd ./about', 'cd ~/about', 'cd About/', '  cd  about ']) {
			expect(aimFor(line, HUB_ID)?.to).toBe('about');
		}
	});

	it('reaches for every destination', () => {
		for (const { id } of DESTINATIONS) expect(aimFor(`cd ${id}`, HUB_ID)?.to).toBe(id);
	});

	it('reaches for nothing otherwise', () => {
		for (const line of ['', 'cd', 'cd ', 'cd ..', 'cd nowhere', 'cd skillsx', 'ls skills']) {
			expect(aimFor(line, HUB_ID)).toBeUndefined();
		}
	});

	it('ignores where you already are', () => {
		expect(aimFor('cd skills', 'skills')).toBeUndefined();
	});
});
