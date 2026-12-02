import { describe, expect, it, vi } from 'vitest';
import { CommandBus } from '$lib/core/messaging/command-bus';
import { EventBus } from '$lib/core/messaging/bus';
import { Live } from '$lib/features/system';
import type { CityCommands, CityEvents, CityReplies } from './messages';
import {
	buildingVoxels,
	NEAR_STREETS,
	pulseVoxels,
	skywayVoxels,
	wardsNear,
	ZONE_COLOUR
} from './metropolis';
import { BUILDINGS, STREETS, lengthOf } from './plan';
import { serveCity } from './serve';
import { createWalker } from './walker';

vi.mock('@babylonjs/lite', () => import('$lib/test/lite-mock'));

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
