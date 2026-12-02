import { describe, expect, it, vi } from 'vitest';
import { CommandBus } from '$lib/core/messaging/command-bus';
import { EventBus } from '$lib/core/messaging/bus';
import { Live } from '$lib/features/system';
import type { CityCommands, CityEvents, CityReplies } from './messages';
import {
	buildingVoxels,
	CITY_THEME,
	SEA,
	NEAR_STREETS,
	pulseVoxels,
	skywayVoxels,
	wardsNear,
	ZONE_COLOUR
} from './metropolis';
import { BUILDINGS, PLACES, STREETS, lengthOf, placeOf, stopOf } from './plan';
import { serveCity } from './serve';
import {
	LATTICE_WARDS,
	latticeCells,
	outsideCity,
	wardCells,
	wildCells,
	WILD,
	colossiCells,
	nearCells,
	towerEye
} from './spires';
import { createWalker } from './walker';

vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));

describe('the wards in the living lattice', () => {
	it('stand on spires with tendrils to their neighbours, and have no megalith', () => {
		const cells = latticeCells();
		expect(cells.length).toBeGreaterThan(1000);
		// one mesh, but still a budget: the thin instances are the cost
		expect(cells.length).toBeLessThan(900_000);
		expect(cells.some((c) => c.kind === 2)).toBe(true);
		expect(LATTICE_WARDS).toContain('edge');
		expect([...LATTICE_WARDS].sort()).toEqual(PLACES.map((p) => p.id).sort());
		expect(cells.filter((c) => c.at.some((v) => v % 1.5 !== 0))).toEqual([]);
	});
});

describe('the tower', () => {
	it('is the tallest thing in the city, lost in the cloud, and the eye hangs in front of it', () => {
		const top = (ward: (typeof PLACES)[number]['id']) =>
			Math.max(...wardCells(ward).map((c) => c.at[1]));
		expect(top('tower')).toBeGreaterThan(top('edge'));
		expect(top('tower')).toBeGreaterThan(top('ledger-quarter'));
		const eye = towerEye();
		const [tx, , tz] = placeOf('tower').centre;
		// west of its spire, on the side the camera looks from, and high enough to be seen
		expect(eye.x).toBeLessThan(tx);
		expect(eye.z).toBe(tz);
		expect(eye.y).toBeGreaterThan(100);
		// nothing of the tower's stone stands where the eye is
		const inEye = wardCells('tower').filter(
			(c) => Math.hypot(c.at[0] - eye.x, c.at[1] - eye.y, c.at[2] - eye.z) < eye.radius
		);
		expect(inEye.filter((c) => c.kind !== 2)).toEqual([]);
	});
});

describe('the country round the city', () => {
	it('is always the same, stands all round and never inside the city, within a budget', () => {
		const wild = wildCells();
		expect(wildCells().length).toBe(wild.length);
		expect(wild.length).toBeGreaterThan(50_000);
		expect(wild.length).toBeLessThan(400_000);
		expect(wild.filter((c) => outsideCity(c.at[0], c.at[2]) < WILD.near - 90)).toEqual([]);
		// all four quarters have something standing in them
		const quarter = (c: { at: number[] }) => `${c.at[0] > -100}${c.at[2] > 0}`;
		expect(new Set(wild.map(quarter)).size).toBe(4);
	});

	it('has colossi that dwarf the wards, and a near haze close round the city', () => {
		const giants = colossiCells();
		expect(colossiCells().length).toBe(giants.length);
		expect(giants.length).toBeLessThan(700_000);
		expect(giants.filter((c) => c.at[1] > 600).length).toBeGreaterThan(0);
		expect(giants.filter((c) => outsideCity(c.at[0], c.at[2]) < 20)).toEqual([]);
		const near = nearCells();
		expect(near.length).toBeGreaterThan(5_000);
		expect(near.filter((c) => outsideCity(c.at[0], c.at[2]) < 40 - 90)).toEqual([]);
	});

	it('hides the horizon: the fog takes the far sea before it ends', () => {
		const seen = 2 ** (-((CITY_THEME.fogDensity * SEA.size * SEA.spacing) ** 2) * 1.442695);
		expect(seen).toBeLessThan(0.001);
	});
});

describe('the lattice and the camera', () => {
	it('keeps every cell clear of the path the camera glides along on its way east', () => {
		// (the tower is looked up at from its own side street: the camera never goes east from it)
		for (const ward of LATTICE_WARDS.filter((w) => w !== 'tower')) {
			const [x, , z] = placeOf(ward).centre;
			const stop = stopOf(ward).wide.position;
			const lane = stop[2] - z;
			const inTheWay = wardCells(ward).filter(
				(c) =>
					Math.abs(c.at[2] - (z + lane)) < 6 &&
					Math.abs(c.at[1] - stop[1]) < 8 &&
					c.at[0] > x - 160 &&
					c.at[0] < x + 60
			);
			expect(
				inTheWay.map((c) => c.at),
				ward
			).toEqual([]);
		}
	});
});

describe('where the camera stands', () => {
	it('is clear of every cell in the city, at each stop and both sizes', () => {
		const cells = [...latticeCells(), ...wildCells(), ...nearCells(), ...colossiCells()];
		const near: string[] = [];
		for (const ward of PLACES) {
			for (const pose of [stopOf(ward.id).wide, stopOf(ward.id).narrow]) {
				const [px, py, pz] = pose.position;
				for (const c of cells)
					if (Math.hypot(c.at[0] - px, c.at[1] - py, c.at[2] - pz) < 16) {
						near.push(`${ward.id} (${px}, ${py}, ${pz})`);
						break;
					}
			}
		}
		expect(near).toEqual([]);
	});
});

describe('the wards drawn', () => {
	it('are the ones within a few streets of the camera, and never the whole city from the harbour', () => {
		const near = wardsNear('harbour');
		expect(near.has('harbour') && near.has('edge') && near.has('service-row')).toBe(true);
		expect(near.has('ledger-quarter')).toBe(false);
		expect(NEAR_STREETS).toBe(2);
	});

	it('follow the camera along the road, and see across the bridge from its head', () => {
		expect(wardsNear('cache-market').has('ledger-quarter')).toBe(true);
		expect(wardsNear('cache-market').has('harbour')).toBe(false);
		expect(wardsNear('bridgehead').has('west-bank')).toBe(true);
	});
});

describe('the city drawn', () => {
	it('gives each machine a bay on its megalith’s face, lit in its zone’s colour', () => {
		for (const b of BUILDINGS) {
			const voxels = buildingVoxels(b);
			const lit = voxels.filter((v) => (v.e ?? 0) > 0);
			expect(lit.length, b.machine).toBe(16);
			for (const v of lit) expect(v.c).toEqual(ZONE_COLOUR[b.zone]);
			// nothing leaves the bay
			for (const v of voxels) {
				expect(Math.abs(v.p[2] - b.at[2])).toBeLessThanOrEqual(b.size / 2 + 1);
				expect(Math.abs(v.p[1] - b.at[1])).toBeLessThanOrEqual(b.size / 2 + 1);
			}
		}
	});

	it('carries every street over the water on a deck high above it, clear of the bays', () => {
		for (const street of STREETS.filter((s) => s.kind !== 'walk')) {
			const voxels = skywayVoxels(street);
			expect(voxels.length, `${street.from}-${street.to}`).toBeGreaterThan(20);
			const high = voxels.filter((v) => v.p[1] > 40);
			expect(high.length).toBeGreaterThan(10);
			// above the top row of bays wherever it meets a west face
			for (const b of BUILDINGS)
				for (const v of voxels)
					if (Math.abs(v.p[0] - b.at[0]) < 2 && Math.abs(v.p[2] - b.at[2]) < b.size / 2)
						expect(Math.abs(v.p[1] - b.at[1])).toBeGreaterThan(b.size / 2);
		}
	});

	it('runs pulses along every street, one voxel every few units, travelling the same way', () => {
		for (const street of STREETS.filter((s) => s.carries.length)) {
			const voxels = pulseVoxels(street);
			expect(voxels.length).toBeGreaterThan(lengthOf(street.path) / 12);
			const phases = voxels.map((v) => v.p2!);
			expect(phases).toEqual([...phases].sort((a, b) => a - b));
		}
	});
});

describe('moving about the city by command', () => {
	const setup = () => {
		const commands = new CommandBus<CityCommands, CityReplies>();
		const events = new EventBus<CityEvents>();
		const walker = createWalker();
		const engine = new Live(1);
		const seen: CityEvents['city.viewed'][] = [];
		events.on('city.viewed', (e) => seen.push(e));
		serveCity(commands, events, walker, engine);
		return { commands, walker, engine, seen };
	};

	it('walks to a neighbouring ward and says which way it went', () => {
		const { commands, seen } = setup();
		expect(commands.ask('city.go', { ward: 'edge' })).toMatchObject({ moved: true });
		expect(seen.at(-1)).toEqual({ ward: 'edge', looking: false });
		expect(commands.ask('city.go', { ward: 'cache-market' })).toMatchObject({ moved: false });
	});

	it('tells you where you can go, and refuses the west region outside the Blackout', () => {
		const { commands } = setup();
		for (const w of [
			'edge',
			'service-row',
			'cache-market',
			'ledger-quarter',
			'canals',
			'bridgehead'
		])
			commands.ask('city.go', { ward: w });
		const west = commands.ask('city.go', { ward: 'west-bank' })!;
		expect(west.moved).toBe(false);
		expect(west.said).toMatch(/Blackout/);
		expect(commands.ask('city.go', { ward: 'nowhere' })?.said).toMatch(/no ward/);
	});

	it('lets you look at any ward, the west too, without moving', () => {
		const { commands, walker, seen } = setup();
		expect(commands.ask('city.look', { ward: 'west-bank' })).toMatchObject({ looked: true });
		expect(seen.at(-1)).toEqual({ ward: 'west-bank', looking: true });
		expect(walker.at).toBe('harbour');
	});

	it('breaks and repairs things in the live city', () => {
		const { commands, engine } = setup();
		expect(commands.ask('city.fail', { target: 'zone:b' })).toMatchObject({ ok: true });
		expect(engine.isUp('ledger-0b')).toBe(false);
		expect(engine.isUp('ledger-0a')).toBe(true);
		expect(commands.ask('city.fail', { target: 'gateway-a' })).toMatchObject({ ok: true });
		expect(commands.ask('city.fail', { target: 'bridge' })).toMatchObject({ ok: true });
		expect(engine.bridgeCut).toBe(true);
		expect(commands.ask('city.fail', { target: 'nonsense' })).toMatchObject({ ok: false });
		commands.dispatch('city.repair', {});
		expect(engine.isUp('ledger-0b')).toBe(true);
		expect(engine.bridgeCut).toBe(false);
	});

	it('cordons, moves slots and reports what the control plane has decided', () => {
		const { commands, engine } = setup();
		for (let i = 0; i < 40; i++) engine.step(0.1);
		for (let i = 0; i < 400; i++) engine.step(0.1);
		expect(commands.ask('city.cordon', { machine: 'platform-a', on: true })).toMatchObject({
			ok: true
		});
		expect(commands.ask('city.cordon', { machine: 'ledger-0a', on: true })).toMatchObject({
			ok: false
		});
		expect(commands.ask('city.rebalance', { slot: 0, to: 1 })).toMatchObject({ ok: true });
		for (let i = 0; i < 200; i++) engine.step(0.1);
		expect(commands.ask('city.report', { what: 'slots' })!.lines.join('\n')).toMatch(
			/shard 1: slots .*0/
		);
		expect(commands.ask('city.report', { what: 'jobs' })!.lines.length).toBeGreaterThan(0);
		expect(engine.city.isCordoned('platform-a')).toBe(true);
	});

	it('runs the live city only as far as the frames ask, and never in one great leap', () => {
		const { engine } = setup();
		expect(engine.started).toBe(false);
		engine.step(0.05);
		expect(engine.started).toBe(true);
		const before = engine.city.now;
		engine.step(30);
		expect(engine.city.now - before).toBeLessThanOrEqual(110);
	});
});
