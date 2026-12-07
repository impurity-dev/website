import { existsSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { BLOCK_FILL, Material, type Block } from '$lib/engine/voxels/town';
import { fromSite, STREET_SITE } from '$lib/kit/atlas';
import { groundCells, STATIONS, wreckCells } from '$lib/visit/later/approach';
import { EYES, standAt, STREET_WAY } from './stands';
import {
	ARCADE,
	BUILDINGS,
	FINE,
	FLOOR,
	GATE,
	HALF,
	LENGTH,
	MOUTH,
	PEOPLE,
	RAIL,
	ROAD,
	STALL_STEAM,
	TRAIN,
	trainAt,
	SIGNS,
	signCharacters,
	STOREY,
	streetBlocks,
	streetPoint,
	STREET_FEET,
	inBore,
	inPassage,
	STREET_FRAME
} from './street';
import { ARCADE_ROOM } from './layout';
import { seededRandom } from '$lib/test/random';

const blocks = streetBlocks();
/** A cube's place in the world. */
const world = (b: Block) => STREET_FRAME.at(b.at);
const made = (material: number) => blocks.filter((b) => b.material === material);

describe('the street’s grid', () => {
	it('turns cubes into the world keeping its handedness, so their faces stay outward', () => {
		const [x, z] = [STREET_FRAME.x, STREET_FRAME.z];
		const y = [0, 1, 0];
		const det =
			x[0] * (y[1] * z[2] - y[2] * z[1]) -
			x[1] * (y[0] * z[2] - y[2] * z[0]) +
			x[2] * (y[0] * z[1] - y[1] * z[0]);
		expect(det).toBeCloseTo(1);
		expect(Math.hypot(...x)).toBeCloseTo(1);
		expect(Math.hypot(...z)).toBeCloseTo(1);
	});

	it('names the materials as the shader does', () => {
		const wgsl = readFileSync('src/lib/engine/shaders/wgsl/town.fragment.wgsl', 'utf8');
		for (const [name, id] of Object.entries(Material)) {
			const found = new RegExp(`const ${name.toUpperCase()}: f32 = (\\d+)\\.0;`).exec(wgsl);
			expect(found?.[1], name).toBe(String(id));
		}
	});
});

describe('the street', () => {
	it('runs from the landing straight away from the city, and stands clear of the water’s wrecks', () => {
		const [mx, , mz] = STREET_FRAME.at([0, 0, 0]);
		const [ex, , ez] = STREET_FRAME.at([0, 0, LENGTH]);
		expect(Math.hypot(ex + 624, ez + 8)).toBeGreaterThan(Math.hypot(mx + 624, mz + 8) + LENGTH - 1);
		const near = (a: readonly number[], b: readonly number[]) =>
			Math.hypot(a[0] - b[0], a[2] - b[2]) < 12;
		const sample = blocks.filter((_, i) => i % 40 === 0).map(world);
		for (const station of STATIONS.slice(1))
			expect(sample.some((at) => near(at, station.position))).toBe(false);
		const wrecks = [...wreckCells(seededRandom(1)), ...groundCells()].filter((c) => c.at[1] > 6);
		expect(sample.some((at) => wrecks.some((w) => near(at, w.at)))).toBe(false);
	});

	it('has two rows of buildings of six to twelve storeys, no two neighbours alike', () => {
		for (const side of [1, -1]) {
			const row = BUILDINGS.filter((b) => b.side === side);
			expect(row.length).toBeGreaterThan(4);
			row.forEach((b, i) => {
				expect(b.storeys).toBeGreaterThanOrEqual(6);
				expect(b.storeys).toBeLessThanOrEqual(12);
				if (i) expect(b.storeys, `${side}:${i}`).not.toBe(row[i - 1].storeys);
			});
		}
		// dressed differently: balconies, fire escapes, setbacks, shutters and glass all appear
		const styles = BUILDINGS.map((b) => b.style);
		expect(styles.some((s) => s.balconies)).toBe(true);
		expect(styles.some((s) => s.fireEscape)).toBe(true);
		expect(styles.some((s) => s.setback !== undefined)).toBe(true);
		expect(new Set(styles.map((s) => s.shop)).size).toBe(2);
		expect(new Set(styles.map((s) => s.window)).size).toBeGreaterThan(1);
	});

	it('has solid fronts: every slot of every building’s front is filled, windows and all', () => {
		const key = (side: number, y: number, s: number) =>
			`${side}:${Math.round(y / FINE)}:${Math.round(s / FINE)}`;
		const filled = new Set(
			blocks
				.filter((b) => Math.abs(b.at[0]) > HALF - 0.1 && Math.abs(b.at[0]) < HALF + 4)
				.map((b) => key(Math.sign(b.at[0]), b.at[1], b.at[2]))
		);
		for (const b of BUILDINGS) {
			const top = FLOOR + b.storeys * STOREY;
			for (let s = b.s0 + FINE / 2; s < b.s1 - FINE; s += FINE)
				for (let y = FLOOR + FINE / 2; y < top - FINE; y += FINE)
					// but where the line runs through them in its tunnel, and the ways through to the quarter
					if (!inBore(b.side * HALF, y, s) && !inPassage(b.side * HALF, y, s))
						expect(filled.has(key(b.side, y, s)), `${b.side} ${s} ${y}`).toBe(true);
		}
	});

	it('has windows, most dark and some lit warm or cool, and things on the walls and roofs', () => {
		const lit = made(Material.Warm).length + made(Material.Cool).length;
		expect(lit).toBeGreaterThan(2000);
		expect(made(Material.Glass).length).toBeGreaterThan(lit / 2);
		expect(made(Material.Cool).length).toBeGreaterThan(500);
		for (const m of [Material.Trim, Material.Metal, Material.Awning, Material.Roof, Material.Stone])
			expect(made(m).length, String(m)).toBeGreaterThan(500);
		// on the roofs: something stands over the parapet of most buildings
		const crowned = BUILDINGS.filter((b) => {
			const top = FLOOR + b.storeys * STOREY;
			return blocks.some(
				(c) =>
					c.at[1] > top + 2.5 &&
					c.at[2] > b.s0 &&
					c.at[2] < b.s1 &&
					Math.sign(c.at[0]) === b.side &&
					Math.abs(c.at[0]) < HALF + b.depth
			);
		});
		expect(crowned.length).toBeGreaterThan(BUILDINGS.length / 2);
	});

	it('has more city behind it, taller, so the view never ends in nothing', () => {
		for (const side of [1, -1]) {
			const far = blocks.filter((b) => b.at[0] * side > HALF + 20);
			expect(far.length).toBeGreaterThan(5000);
			expect(far.reduce((high, b) => Math.max(high, b.at[1]), 0)).toBeGreaterThan(150);
		}
		expect(blocks.some((b) => b.at[2] > LENGTH + 33 && b.at[1] > 100)).toBe(true);
	});

	it('leaves the way clear: nothing in the eyes from the door to the shut end, and the door open', () => {
		// tentacles, the portal and the lash are hidden until the turn and the fall
		const hidden: number[] = [Material.Tendril, Material.Portal, Material.Veil, Material.Lash];
		const solid = blocks.filter((b) => !hidden.includes(b.material)).map(world);
		// down in the street: from where the station's stairs come down to the arcade's door
		for (let s = STREET_WAY.distanceTo('mouth'); s <= STREET_WAY.length; s += 1) {
			const { at } = STREET_WAY.pointOn(s);
			const inTheWay = solid.filter(
				(c) =>
					Math.hypot(c[0] - at[0], c[2] - at[2]) < 2.5 && c[1] > at[1] - 0.5 && c[1] < at[1] + 9
			);
			expect(inTheWay, `at ${s}`).toEqual([]);
		}
		// open: its doors are drawn only once they have shut behind you (`marks.ts`)
		const doorway = blocks.filter(
			(b) =>
				b.material !== Material.Doors &&
				b.at[2] > ARCADE.s - 0.5 &&
				b.at[2] < ARCADE.s + 1.5 &&
				Math.abs(b.at[0]) < ARCADE.door.half - 1 &&
				b.at[1] > FLOOR + 1 &&
				b.at[1] < FLOOR + ARCADE.door.high - 1
		);
		expect(doorway).toEqual([]);
		// the room inside is the arcade's to build: nothing of the street's stands in it
		expect(
			blocks.filter(
				(b) =>
					Math.abs(b.at[0]) < ARCADE_ROOM.half &&
					b.at[1] > FLOOR + 0.5 &&
					b.at[1] < FLOOR + ARCADE_ROOM.high &&
					b.at[2] > ARCADE_ROOM.s &&
					b.at[2] < ARCADE_ROOM.s + ARCADE_ROOM.deep
			)
		).toEqual([]);
		// lit neon round it
		expect(
			made(Material.Neon).some(
				(b) => Math.abs(b.at[0]) < ARCADE.door.half + 1 && b.at[2] < ARCADE.s + 1
			)
		).toBe(true);
	}, 60_000);

	it('has a road under every step, gate to arcade, its top just under the feet', () => {
		const road = new Set(
			[
				...made(Material.Asphalt),
				...made(Material.Paint),
				...made(Material.Trim),
				...made(Material.Ours)
			]
				.filter((b) => b.at[1] < ROAD)
				.map((b) => `${Math.floor(b.at[0] / FINE)},${Math.floor(b.at[2] / FINE)}`)
		);
		for (let s = GATE.s + 1; s < ARCADE.s; s += FINE)
			for (const u of [-6, -2, 0.4, 3, 6])
				expect(road.has(`${Math.floor(u / FINE)},${Math.floor(s / FINE)}`), `${u}, ${s}`).toBe(
					true
				);
		// over the sea's floor, so the floor never shows through it
		expect(Math.min(...made(Material.Asphalt).map((b) => b.at[1] - FINE / 2))).toBe(FLOOR);
		for (const id of ['door', 'stall', 'mouth'] as const) {
			expect(STREET_WAY.feet[id][1]).toBe(STREET_FEET);
			expect(standAt(id).position[1]).toBe(STREET_FEET + EYES);
		}
		expect(STREET_FEET).toBeGreaterThan(ROAD);
		// the road's slabs are drawn to meet (the shader undoes the gap every cube has)
		const vertex = readFileSync('src/lib/engine/shaders/wgsl/town.vertex.wgsl', 'utf8');
		expect(vertex).toContain(`1.0 / ${BLOCK_FILL}`);
	});

	it('is closed in: from every stand, wherever you look level or a little up, a wall is near', () => {
		// what stands where, in cells of the coarse grid of the street's own frame
		const key = (u: number, y: number, s: number) =>
			`${Math.floor(u / 1.5)},${Math.floor(y / 1.5)},${Math.floor(s / 1.5)}`;
		const filled = new Set<string>();
		for (const b of blocks) {
			if (b.material === Material.Tendril) continue;
			const half = b.size / 2;
			for (let u = b.at[0] - half + 0.1; u < b.at[0] + half; u += 0.75)
				for (let y = b.at[1] - half + 0.1; y < b.at[1] + half; y += 0.75)
					for (let s = b.at[2] - half + 0.1; s < b.at[2] + half; s += 0.75)
						filled.add(key(u, y, s));
		}
		const [ox, , oz] = STREET_FRAME.at([0, 0, 0]);
		const local = ([x, , z]: number[]) => {
			const [dx, dz] = [x - ox, z - oz];
			return {
				u: dx * STREET_FRAME.x[0] + dz * STREET_FRAME.x[2],
				s: dx * STREET_FRAME.z[0] + dz * STREET_FRAME.z[2]
			};
		};
		for (const id of ['mouth', 'stall', 'door'] as const) {
			const { u, s } = local(STREET_WAY.feet[id]);
			const eyes = standAt(id).position[1];
			for (const up of [0, 0.08, 0.16])
				for (let turn = 0; turn < 360; turn += 3) {
					const a = (turn * Math.PI) / 180;
					let hit = false;
					for (let d = 1; d < 200 && !hit; d += 0.75)
						hit = filled.has(key(u + Math.sin(a) * d, eyes + d * up, s + Math.cos(a) * d));
					expect(hit, `${id}, ${turn}°, ${up} up`).toBe(true);
				}
		}
		// and turned round at the start, the street is shut a few strides behind you
		const { u, s } = local(STREET_WAY.feet.mouth);
		const back = Array.from({ length: 40 }, (_, d) => key(u, STREET_FEET + 4, s - d));
		expect(back.some((k) => filled.has(k))).toBe(true);
	});

	it('grows tentacles into the street, to be shown only once the world has turned', () => {
		const tentacles = made(Material.Tendril);
		expect(tentacles.length).toBeGreaterThan(100);
		expect(tentacles.some((b) => Math.abs(b.at[0]) < HALF - 4)).toBe(true);
		const roots = tentacles.filter((b) => b.along === 0);
		expect(roots.every((b) => Math.abs(Math.abs(b.at[0]) - HALF) < 3.6)).toBe(true);
	});

	it('has lanterns of their own seeds, strung across the street over the eyes', () => {
		const lanterns = made(Material.Lantern);
		expect(lanterns.length).toBeGreaterThan(40);
		// each its own seed: they go out one by one
		expect(new Set(lanterns.map((b) => b.seed)).size).toBeGreaterThan(20);
		for (const b of lanterns)
			if (Math.abs(b.at[0]) < HALF - 7.5) expect(b.at[1]).toBeGreaterThan(STREET_FEET + 6.4);
	});
});

describe('the street’s signs', () => {
	it('are Japanese and English together, each hung in the street', () => {
		const japanese = SIGNS.filter((s) => new RegExp('[\\u3000-\\u9fff]').test(s.text));
		expect(japanese.length).toBeGreaterThan(4);
		expect(SIGNS.length - japanese.length).toBeGreaterThan(2);
		const [ox, , oz] = STREET_FRAME.at([0, 0, 0]);
		for (const sign of SIGNS) {
			const s = (sign.at[0] - ox) * STREET_FRAME.z[0] + (sign.at[2] - oz) * STREET_FRAME.z[2];
			expect(s, sign.id).toBeGreaterThan(GATE.s);
			expect(s, sign.id).toBeLessThanOrEqual(ARCADE.s);
		}
		expect(SIGNS.map((s) => s.text)).toEqual(expect.arrayContaining(['IRIS', 'アイリス']));
		expect(SIGNS.filter((s) => s.flicker === 'odd').map((s) => s.text)).toEqual(['見']);
	});

	it('use only characters the Japanese font was cut down to', () => {
		const list = 'static/fonts/noto-sans-jp-subset.txt';
		expect(existsSync(list), `${list} is made by scripts/subset-jp.mjs`).toBe(true);
		const kept = new Set(readFileSync(list, 'utf8').trim());
		const missing = [...signCharacters()].filter((c) => /[^\x20-\x7e]/.test(c) && !kept.has(c));
		expect(missing).toEqual([]);
	});
});

describe('the train over the rail', () => {
	const passes = () => {
		const out: { from: number; to: number; first: number; last: number }[] = [];
		let open: (typeof out)[number] | undefined;
		for (let t = 0; t < 400; t += 0.05) {
			const at = trainAt(t);
			if (at === undefined) {
				if (open) out.push(open);
				open = undefined;
			} else if (!open) open = { from: t, to: t, first: at, last: at };
			else Object.assign(open, { to: t, last: at });
		}
		return out;
	};

	it('comes by now and then, 40 to 60 seconds apart, never the same gap twice', () => {
		expect(trainAt(0)).toBeUndefined();
		const all = passes();
		expect(all.length).toBeGreaterThan(4);
		expect(all[0].from).toBeCloseTo(TRAIN.first, 0);
		const gaps = all.slice(1).map((p, i) => p.from - all[i].to);
		for (const gap of gaps) {
			expect(gap).toBeGreaterThanOrEqual(TRAIN.every[0] - 0.1);
			expect(gap).toBeLessThanOrEqual(TRAIN.every[1] + 0.1);
		}
		expect(new Set(gaps.map((g) => g.toFixed(1))).size).toBeGreaterThan(1);
	});

	it('crosses the whole street each time, one way then the other, at its speed', () => {
		const all = passes();
		for (const p of all) {
			// from out of sight on one side to out of sight on the other
			expect(Math.min(Math.abs(p.first), Math.abs(p.last))).toBeGreaterThan(HALF + 30);
			expect(Math.sign(p.first)).not.toBe(Math.sign(p.last));
			expect(Math.abs(p.last - p.first) / (p.to - p.from)).toBeCloseTo(TRAIN.speed, -1);
		}
		expect(Math.sign(all[0].first)).not.toBe(Math.sign(all[1].first));
	});

	it('is built over the rail, its windows lit, and moved by the shader alone', () => {
		const body = made(Material.Train);
		const lit = made(Material.TrainLit);
		expect(body.length).toBeGreaterThan(300);
		expect(lit.length).toBeGreaterThan(40);
		for (const b of [...body, ...lit]) {
			expect(b.at[1]).toBeGreaterThan(RAIL.y + 1.5);
			expect(Math.abs(b.at[2] - RAIL.s)).toBeLessThanOrEqual(TRAIN.half);
		}
		const vertex = readFileSync('src/lib/engine/shaders/wgsl/town.vertex.wgsl', 'utf8');
		expect(vertex).toContain(
			`material > ${Material.Train - 0.5} && material < ${Material.TrainLit + 0.5}`
		);
	});
});

describe('the stall’s steam', () => {
	it('rises off the pot under the awning, and drifts out into the street', () => {
		const [ox, , oz] = STREET_FRAME.at([0, 0, 0]);
		const u = (x: number, z: number) =>
			-((x - ox) * STREET_FRAME.x[0] + (z - oz) * STREET_FRAME.x[2]);
		const at = STALL_STEAM.at;
		expect(Math.abs(u(at[0], at[2]))).toBeGreaterThan(HALF - 3);
		const drifted = u(at[0] + STALL_STEAM.drift[0], at[2] + STALL_STEAM.drift[1]);
		expect(Math.abs(drifted)).toBeLessThan(Math.abs(u(at[0], at[2])));
	});
});

describe('the street in the world', () => {
	it('stands wholly in the ground the atlas keeps for it, so nothing of the city grows into it', () => {
		const outside = blocks.map(world).filter(([x, , z]) => fromSite(STREET_SITE, x, z) > 0);
		expect(outside).toEqual([]);
		// measured from where the atlas says, running away from the harbour
		expect(streetPoint(-MOUTH, 0, STREET_SITE.origin[1])).toEqual(STREET_SITE.origin);
	});
});

describe('the people in the street', () => {
	it('are drawn whole, out of the way you walk, and on the ground', () => {
		for (const person of PEOPLE) {
			const theirs = blocks.filter(
				(b) =>
					b.seed === person.seed &&
					[Material.Skin, Material.Cloth, Material.Hair].includes(b.material as never)
			);
			expect(theirs.length, `${person.seed}`).toBeGreaterThan(40);
			// clear of the middle of the road, where you walk
			expect(Math.abs(person.at[0])).toBeGreaterThan(4);
		}
		expect(PEOPLE.filter((p) => p.pose === 'work')).toHaveLength(1);
		expect(PEOPLE.filter((p) => p.pose === 'umbrella').length).toBeGreaterThanOrEqual(3);
	});
});
