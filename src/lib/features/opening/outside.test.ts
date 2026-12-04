import { describe, expect, it } from 'vitest';
import { createOutside, facingOutside, LOOKS, SPOTS, THINGS } from './outside';
import { ahead, allCoverCells, BUOY, LOOK_AT, OUTSIDE } from './approach';
import { streetBlocks, ROAD, STREET_FRAME } from './street';
import { Material } from '$lib/engine/voxels/town';
import { seededRandom } from '$lib/test/random';
import { Kind } from '$lib/engine/voxels/lattice';
import { STATIONS } from './approach';

const out = () => {
	const water = createOutside();
	water.start();
	return water;
};

describe('the street outside', () => {
	it('lists what can be made out, and where you are', () => {
		const street = out();
		expect(street.hear('ls').lines.join(' ')).toMatch(
			/jack\.log.*stall\/.*door\/.*vending.*shutter.*IRIS.*no other way out/
		);
		expect(street.hear('pwd').lines).toEqual(['/outside/mouth']);
	});

	it('is walked about with cd, and each place has something to read when you are at it', () => {
		const street = out();
		expect(street.hear('cat menu.txt')).toMatchObject({ error: expect.stringMatching(/cd stall/) });
		expect(street.hear('cd stall').lines[0]).toBe('you walk to the stall.');
		expect(street.spot).toBe('stall');
		expect(street.hear('cat menu.txt').lines.join(' ')).toMatch(/NOODLES/);
		expect(street.hear('go arcade/').lines[0]).toMatch(/arcade's door/);
		expect(street.spot).toBe('door');
		expect(street.hear('cat door/hours.txt').lines.join(' ')).toMatch(/ALWAYS OPEN/);
		street.hear('cd ..');
		expect(street.machine.path()).toEqual(['outside:mouth']);
	});

	it('lets you into the arcade once you are at its doors, and not before', () => {
		const street = out();
		const walked = street.hear('cd arcade');
		expect(walked.enter).toBeUndefined();
		expect(walked.lines.join(' ')).toMatch(/cd arcade again/);
		expect(street.spot).toBe('door');
		const reply = street.hear('cd arcade');
		expect(reply.enter).toBe(true);
		expect(reply.lines[0]).toMatch(/doors slide open/);
	});

	it('has a line for every thing that can be looked at', () => {
		const street = out();
		for (const thing of THINGS) {
			const reply = street.hear(`look ${thing}`);
			expect(reply.error, thing).toBeUndefined();
			expect(reply.look).toBe(thing);
			expect(reply.lines[0]).not.toMatch(/^you look at/);
		}
		expect(street.hear('look tower').look).toBe('eye');
	});

	it('offers no way out of the street, however it is asked', () => {
		for (const line of [
			'cd about',
			'cd /skills',
			'go gates',
			'cd ~/projects',
			'go tower',
			'cd out'
		]) {
			const street = out();
			const reply = street.hear(line);
			expect(reply.error, line).toMatch(/no route.*shut.*skip/);
			expect(reply.look).toBe('shutter');
			expect(street.spot).toBe('mouth');
		}
	});

	it('is never noticed in the street, however long it is wandered: the arcade comes first', () => {
		const street = out();
		for (const line of [
			'cd stall',
			'cat menu.txt',
			'cd mouth',
			'cd about',
			'cd about',
			'look tower'
		])
			expect(street.hear(line).enter, line).toBeUndefined();
		expect(street.tries).toBe(2);
	});

	it('leads to the arcade by taking what is suggested', () => {
		const street = out();
		let entered = false;
		for (let i = 0; i < 12 && !entered; i++) entered = !!street.hear(street.suggest()).enter;
		expect(entered).toBe(true);
	});

	it('leaves other words to others', () => {
		expect(out().hear('theme nord').ours).toBe(false);
		expect(out().hear('mount /dev/causeway').ours).toBe(false);
	});

	it('has a stand for every place, in the street, and a point to look at for everything', () => {
		for (const spot of SPOTS) {
			const [, y] = OUTSIDE[spot].position;
			expect(y).toBeGreaterThanOrEqual(7);
		}
		for (const look of LOOKS) expect(LOOK_AT[look], look).toBeDefined();
		expect(LOOK_AT.eye[1]).toBeGreaterThan(200);
	});
});

describe('typing out there', () => {
	it('turns the head toward what is being named, more surely as it is spelt', () => {
		expect(facingOutside('cd st')).toMatchObject({ what: 'water:stall' });
		expect(facingOutside('look eye')).toEqual({ what: 'water:eye', strength: 1 });
		expect(facingOutside('cd ar')).toMatchObject({ what: 'water:arcade' });
		expect(facingOutside('look ve')!.strength).toBeLessThan(1);
		expect(facingOutside('cd nowhere')).toBeUndefined();
		expect(facingOutside('ls')).toBeUndefined();
	});
});

describe('what there is out on the water', () => {
	const near = (at: number[], reach: number) =>
		allCoverCells(seededRandom(2)).filter(
			(c) => Math.hypot(c.at[0] - at[0], c.at[2] - at[2]) < reach
		);

	it('stands in the lattice you are drawn in: a buoy, and each wreck', () => {
		for (const at of [BUOY, ahead(1), ahead(2), ahead(3)])
			expect(near(at, 14).length, String(at)).toBeGreaterThan(20);
		// its lamp is a lit cell at the top of the mast, not a door's film with no door's colour
		const top = near(BUOY, 6).filter((c) => c.at[1] > 18);
		expect(top.map((c) => c.kind)).toContain(Kind.Road);
	});

	it('is stood at on the approach with the wreck close before you and the city beyond it', () => {
		for (const i of [1, 2, 3]) {
			const { position } = STATIONS[i];
			const wreck = Math.hypot(ahead(i)[0] - position[0], ahead(i)[2] - position[2]);
			expect(wreck).toBeGreaterThan(8);
			expect(wreck).toBeLessThan(20);
			// ground underfoot, and nothing in the eyes
			expect(near(position, 6).filter((c) => c.at[1] > 6)).toEqual([]);
		}
	});
});

describe('where you arrive', () => {
	it('is the road at the shut end of the street: no platform, the road under your feet', () => {
		const [x, y, z] = OUTSIDE.mouth.position;
		const road = streetBlocks()
			.filter((b) => b.material === Material.Asphalt || b.material === Material.Paint)
			.map((b) => STREET_FRAME.at(b.at));
		const under = road.filter((at) => Math.hypot(at[0] - x, at[2] - z) < 1);
		expect(under.length).toBeGreaterThan(0);
		// the eyes a person's height over the road's top
		expect(y - ROAD).toBeGreaterThan(5);
		expect(y - ROAD).toBeLessThan(9);
		// and nothing of ours is drawn there: the green ground starts far out on the water
		const ours = allCoverCells(seededRandom(2)).filter(
			(c) => c.kind === Kind.Road && Math.hypot(c.at[0] - x, c.at[2] - z) < 60
		);
		expect(ours).toEqual([]);
	});
});
