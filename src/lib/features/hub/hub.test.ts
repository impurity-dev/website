import { describe, expect, it } from 'vitest';
import { rising } from '../city/terrain';
import { createHub } from './hub';

const fresh = (ghost = false) => {
	const hub = createHub({ ghost: () => ghost });
	hub.reset();
	hub.welcome();
	return hub;
};

describe('the causeway puzzle', () => {
	it('starts with the way under the water, and the crew saying what is wrong', () => {
		const spoken: string[][] = [];
		const hub = createHub();
		hub.onSaid((l) => spoken.push(l));
		hub.reset();
		hub.welcome();
		expect(hub.path()).toEqual(['hub:chapter', 'chapter:investigating', 'puzzle:look']);
		expect(spoken.flat().join(' ')).toMatch(/causeway is not up/);
		expect(rising.revealed).toBe(0);
	});

	it('follows the world: reading the log is the first step, mounting the volume is the last', () => {
		const hub = fresh();
		expect(hub.puzzle!.step).toBe('look');
		expect(hub.exec('cat', ['/var/log/causeway.log']).lines.join(' ')).toMatch(
			/is the volume mounted/
		);
		expect(hub.puzzle!.step).toBe('mount');
		expect(hub.exec('mount', ['/dev/causeway', '/mnt/spare']).lines[0]).toMatch(
			/mounted on \/mnt\/spare/
		);
		// mounted, but in the wrong place: still not solved
		expect(hub.path().at(-1)).toBe('puzzle:mount');
		expect(hub.exec('umount', ['/mnt/spare']).lines[0]).toMatch(/unmounted/);
		const done = hub.exec('mount', ['/mnt/causeway']);
		expect(done.lines[0]).toMatch(/\/dev\/causeway mounted on \/mnt\/causeway/);
		expect(hub.chapter.state).toBe('solved');
		expect(done.said!.join(' ')).toMatch(/tiles are coming up/);
	});

	it('accepts either way of mounting, and says what is wrong with a wrong one', () => {
		const a = fresh();
		a.exec('mount', ['/dev/causeway', '/mnt/causeway']);
		expect(a.chapter.state).toBe('solved');
		const b = fresh();
		expect(b.exec('mount', ['/dev/nowhere', '/mnt/causeway']).error).toMatch(
			/special device does not exist/
		);
		expect(b.exec('mount', ['/dev/causeway', '/mnt/elsewhere']).error).toMatch(
			/mount point does not exist/
		);
		expect(b.exec('mount', ['/nowhere']).error).toMatch(/fstab/);
		expect(b.chapter.state).toBe('investigating');
		b.exec('mount', ['/dev/causeway', '/mnt/causeway']);
		expect(b.exec('mount', ['/dev/causeway', '/mnt/causeway']).error).toMatch(/already mounted/);
		expect(b.exec('ls', ['/mnt/causeway']).lines).toContain('tiles.idx');
	});

	it('shows an empty mount point before, the tiles after', () => {
		const hub = fresh();
		expect(hub.exec('ls', ['/mnt/causeway']).lines).toEqual(['(empty)']);
		expect(hub.exec('lsblk', []).lines.join('\n')).toMatch(/causeway\s+2G\s+ext4\s*$/m);
		hub.exec('mount', ['/mnt/causeway']);
		expect(hub.exec('lsblk', []).lines.join('\n')).toMatch(/\/mnt\/causeway/);
		expect(hub.exec('cat', ['/mnt/causeway/README']).lines[0]).toMatch(/mounted/);
	});

	it('climbs a ladder of hints that ends in the command', () => {
		const hub = fresh();
		hub.exec('lsblk', []);
		const rungs = [hub.hint()[0], hub.hint()[0], hub.hint()[0], hub.hint()[0]];
		expect(rungs[0]).toMatch(/lsblk/);
		expect(rungs[2]).toMatch(/mount \/dev\/causeway \/mnt\/causeway/);
		// it stays on the last rung
		expect(rungs[3]).toBe(rungs[2]);
	});

	it('refuses the way until it is solved, then lets the visitor go and the way rises', () => {
		const hub = fresh();
		expect(hub.gate('plaza:edge')).toMatch(/under the water/);
		expect(hub.gate('plaza:harbour')).toBeUndefined();
		hub.exec('mount', ['/mnt/causeway']);
		expect(hub.gate('plaza:edge')).toBeUndefined();
		hub.tick(1);
		expect(hub.chapter.state).toBe('emerging');
		expect(rising.revealed).toBeGreaterThan(20);
		hub.departed();
		expect(hub.chapter.state).toBe('crossing');
		expect(rising.whole).toBe(false);
		hub.arrived('plaza:edge');
		expect(hub.chapter.state).toBe('there');
	});

	it('can be skipped, and ghost solves it by itself', () => {
		const hub = fresh();
		expect(hub.skip().join(' ')).toMatch(/skipped/);
		expect(hub.chapter.state).toBe('solved');
		expect(hub.skip().join(' ')).toMatch(/nothing to skip/);
		const ghost = fresh(true);
		expect(ghost.gate('plaza:edge')).toBeUndefined();
		expect(ghost.chapter.state).toBe('solved');
	});

	it('begins again with a new visit', () => {
		const hub = fresh();
		hub.exec('mount', ['/mnt/causeway']);
		hub.reset();
		expect(hub.world.mounted('/dev/causeway')).toBe(false);
		expect(rising.revealed).toBe(0);
		expect(hub.chapter.state).toBe('here');
	});

	it('does not let the way be stood on before it has risen', () => {
		const hub = fresh();
		const tiles = hub.tiles();
		expect(tiles.length).toBeGreaterThan(50);
		expect(tiles.at(-1)!.d).toBeGreaterThan(40);
	});
});
