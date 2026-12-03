import { describe, expect, it } from 'vitest';
import { createOutside, facingOutside, NOTICE, SPOTS } from './outside';
import { allCoverCells, LOOK_AT, OUTSIDE, PLATFORM, platformCells } from './approach';
import { seededRandom } from '$lib/test/random';
import { Kind, snap } from '$lib/engine/voxels/lattice';
import { STATIONS } from './approach';

const out = () => {
	const water = createOutside();
	water.start();
	return water;
};

describe('the water outside', () => {
	it('lists what can be made out, and where you are', () => {
		const water = out();
		expect(water.hear('ls').lines.join(' ')).toMatch(/jack\.log.*buoy\/.*hull\/.*gates/);
		expect(water.hear('pwd').lines).toEqual(['/outside/landing']);
	});

	it('is waded about with cd, and each place has something to read when you are at it', () => {
		const water = out();
		expect(water.hear('cat buoy.log')).toMatchObject({ error: expect.stringMatching(/cd buoy/) });
		expect(water.hear('cd buoy').lines[0]).toBe('you wade to the buoy.');
		expect(water.spot).toBe('buoy');
		expect(water.hear('cat buoy.log').lines.join(' ')).toMatch(/clients seen yesterday/);
		expect(water.hear('go hull/').lines[0]).toMatch(/hull/);
		expect(water.hear('cat hull/name.txt').lines.join(' ')).toMatch(/DO NOT LOOK UP/);
		water.hear('cd ..');
		expect(water.machine.path()).toEqual(['outside:landing']);
	});

	it('offers no way to the city from out here, however it is asked', () => {
		for (const line of ['cd about', 'cd /skills', 'go gates', 'cd ~/projects', 'go tower']) {
			const water = out();
			const reply = water.hear(line);
			expect(reply.error, line).toMatch(/no route.*skip/);
			expect(reply.look).toBe('gates');
			expect(water.spot).toBe('landing');
		}
	});

	it('is noticed after enough wading, reading or trying the gates, and not before', () => {
		const wading = out();
		for (const spot of ['buoy', 'hull', 'buoy', 'landing']) wading.hear(`cd ${spot}`);
		expect(wading.noticed).toBe(false);
		wading.hear('cd pylon');
		expect(wading.noticed).toBe(true);
		const trying = out();
		for (let i = 1; i < NOTICE.gates; i++) trying.hear('cd about');
		expect(trying.noticed).toBe(false);
		trying.hear('cd about');
		expect(trying.noticed).toBe(true);
		const looking = out();
		for (let i = 0; i < 20; i++) looking.hear('look tower');
		for (let i = 0; i < 20; i++) looking.hear('ls');
		expect(looking.noticed).toBe(false);
	});

	it('can be gone through by taking what is suggested', () => {
		const water = out();
		for (let i = 0; i < 12 && !water.noticed; i++) water.hear(water.suggest());
		expect(water.noticed).toBe(true);
	});

	it('leaves other words to others', () => {
		expect(out().hear('theme nord').ours).toBe(false);
		expect(out().hear('mount /dev/causeway').ours).toBe(false);
	});

	it('has a stand for every place, on the water and clear of the city, and a point to look at', () => {
		for (const spot of SPOTS) {
			const [x, y] = OUTSIDE[spot].position;
			expect(x, spot).toBeLessThan(STATIONS[3].position[0] + 40);
			expect(y).toBeGreaterThanOrEqual(9);
			expect(LOOK_AT[spot]).toBeDefined();
		}
		expect(LOOK_AT.eye[1]).toBeGreaterThan(200);
	});
});

describe('typing out there', () => {
	it('turns the head toward what is being named, more surely as it is spelt', () => {
		expect(facingOutside('cd py')).toMatchObject({ what: 'water:pylon' });
		expect(facingOutside('look eye')).toEqual({ what: 'water:eye', strength: 1 });
		expect(facingOutside('go w')!.strength).toBeLessThan(1);
		expect(facingOutside('cd nowhere')).toBeUndefined();
		expect(facingOutside('ls')).toBeUndefined();
	});
});

describe('what there is to wade to', () => {
	const near = (at: number[], reach: number) =>
		allCoverCells(seededRandom(2)).filter(
			(c) => Math.hypot(c.at[0] - at[0], c.at[2] - at[2]) < reach
		);

	it('stands in the lattice you are drawn in: a buoy, and each wreck', () => {
		for (const spot of ['buoy', 'hull', 'pylon', 'wheel'] as const)
			expect(near(LOOK_AT[spot], 14).length, spot).toBeGreaterThan(20);
		// its lamp is a lit cell at the top of the mast, not a door's film with no door's colour
		const top = near(LOOK_AT.buoy, 6).filter((c) => c.at[1] > 18);
		expect(top.map((c) => c.kind)).toContain(Kind.Road);
	});

	it('is stood at with the wreck close before you and the city beyond it', () => {
		for (const [i, spot] of (['hull', 'pylon', 'wheel'] as const).entries()) {
			const { position, target } = OUTSIDE[spot];
			expect(target).toEqual(STATIONS[i + 1].target);
			const wreck = Math.hypot(LOOK_AT[spot][0] - position[0], LOOK_AT[spot][2] - position[2]);
			expect(wreck).toBeGreaterThan(8);
			expect(wreck).toBeLessThan(20);
			// ground underfoot, and nothing in the eyes
			expect(
				near(position, 6).filter((c) => c.at[1] > 6),
				spot
			).toEqual([]);
		}
	});
});

describe('where you arrive', () => {
	it('is a platform under your feet at the landing, lit at its rim, the sea all round', () => {
		const cells = platformCells();
		const [, y] = OUTSIDE.landing.position;
		const [x, z] = [snap(OUTSIDE.landing.position[0]), snap(OUTSIDE.landing.position[2])];
		const across = (c: { at: number[] }) => Math.hypot(c.at[0] - x, c.at[2] - z);
		expect(cells.some((c) => across(c) < 1)).toBe(true);
		expect(Math.max(...cells.map(across))).toBeLessThanOrEqual(PLATFORM.radius);
		// the top is under the feet, the eyes over it
		const top = Math.max(...cells.map((c) => c.at[1]));
		expect(top).toBeLessThan(y - 4);
		expect(top).toBeGreaterThan(2);
		const rim = cells.filter((c) => across(c) > PLATFORM.radius - 1.5);
		expect(rim.length).toBeGreaterThan(12);
		expect(rim.every((c) => c.kind === Kind.Road)).toBe(true);
		// and it is drawn with the rest of what stands on the water
		const drawn = new Set(allCoverCells(seededRandom(2)).map((c) => c.at.join()));
		expect(cells.every((c) => drawn.has(c.at.join()))).toBe(true);
	});
});
