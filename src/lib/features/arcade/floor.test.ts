import { describe, expect, it } from 'vitest';
import { createFloor, facingInside } from './floor';
import { arcadeBlocks } from './interior';
import { ROOM, SPOTS, STANDS, THINGS, thingsAt } from './room';
import { Material } from '$lib/engine/voxels/town';

const floor = () => {
	const f = createFloor();
	f.start();
	return f;
};

describe('the arcade’s floor', () => {
	it('starts at the doors, and walks to any spot by name, or by a thing at it', () => {
		const f = floor();
		expect(f.path()).toEqual(['floor:door']);
		expect(f.hear('cd row').lines[0]).toBe('you walk over to the row.');
		expect(f.spot).toBe('row');
		f.hear('go claw/');
		expect(f.spot).toBe('claw');
		f.hear('cd jukebox');
		expect(f.spot).toBe('booth');
		expect(f.hear('cd nowhere').error).toMatch(/nowhere by that name/);
		expect(f.hear('pwd').lines).toEqual(['/arcade/booth']);
	});

	it('lists the things at a spot, and the other spots', () => {
		const f = floor();
		f.hear('cd row');
		const listed = f.hear('ls').lines.join(' ');
		for (const t of thingsAt('row')) expect(listed).toContain(t.id);
		expect(listed).toMatch(/other spots: door\/.*back\//);
		expect(f.hear('ls counter').lines).toContain('bell');
	});

	it('leaves only from the doors: cd .. elsewhere walks back to them first', () => {
		const f = floor();
		f.hear('cd back');
		const first = f.hear('cd ..');
		expect(first.left).toBeUndefined();
		expect(f.spot).toBe('door');
		expect(f.hear('cd ..').left).toBe(true);
		const g = floor();
		g.hear('cd claw');
		expect(g.hear('exit').left).toBe(true);
	});

	it('has a look for every spot and thing, and reads what is written only from close by', () => {
		const f = floor();
		for (const spot of SPOTS) expect(f.hear(`look ${spot}`).lines[0], spot).toBeTruthy();
		for (const thing of THINGS) {
			const reply = f.hear(`look ${thing.id}`);
			expect(reply.error, thing.id).toBeUndefined();
			expect(reply.look).toBe(thing.id);
		}
		expect(f.hear('cat corkboard').error).toMatch(/cd back first/);
		f.hear('cd back');
		expect(f.hear('cat corkboard').lines.join(' ')).toMatch(/TOURNAMENT/);
	});

	it('leaves other words to others, and turns the head as a name is typed', () => {
		expect(floor().hear('theme nord').ours).toBe(false);
		expect(facingInside('look jukeb')).toMatchObject({ what: 'arcade:jukebox' });
		expect(facingInside('cd cl')).toMatchObject({ what: 'arcade:claw' });
		expect(facingInside('cd c')).toBeUndefined();
	});

	it('never names what watches, nor says plainly that you are watched', () => {
		const words = THINGS.flatMap((t) => [t.look, ...(t.text ?? [])])
			.join(' ')
			.toLowerCase();
		expect(words).not.toMatch(/watcher|watching you|being watched/);
	});
});

describe('the arcade’s room', () => {
	const blocks = arcadeBlocks();

	it('stands every spot inside the walls, under the ceiling, with nothing in the eyes', () => {
		for (const spot of SPOTS) {
			const [x, , z] = STANDS[spot].feet;
			expect(x).toBeGreaterThan(ROOM.left + 2);
			expect(x).toBeLessThan(ROOM.right - 2);
			expect(z).toBeGreaterThan(ROOM.front + 2);
			expect(z).toBeLessThan(ROOM.back - 2);
			const inTheWay = blocks.filter(
				(b) => Math.hypot(b.at[0] - x, b.at[2] - z) < 1.5 && b.at[1] > 0.5 && b.at[1] < 8.5
			);
			expect(inTheWay, spot).toEqual([]);
		}
	});

	it('is lit by its cabinets, neon and strips, with glass doors to the street', () => {
		const made = (m: number) => blocks.filter((b) => b.material === m).length;
		expect(made(Material.Screen)).toBeGreaterThan(50);
		expect(made(Material.Neon)).toBeGreaterThan(300);
		expect(made(Material.Cool)).toBeGreaterThan(50);
		expect(made(Material.Glass)).toBeGreaterThan(100);
		// and closed all round: a wall at every side
		for (const [x, z] of [
			[ROOM.left - 0.375, 20],
			[ROOM.right + 0.375, 20],
			[0, ROOM.back + 0.375],
			[0, ROOM.front - 0.375]
		])
			expect(
				blocks.some(
					(b) =>
						Math.abs(b.at[0] - x) < 0.8 && Math.abs(b.at[2] - z) < 0.8 && b.at[1] > 3 && b.at[1] < 4
				)
			).toBe(true);
	});
});
