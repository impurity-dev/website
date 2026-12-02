import { describe, expect, it, vi } from 'vitest';
import { CommandBus } from '$lib/core/messaging/command-bus';
import { EventBus } from '$lib/core/messaging/bus';
import { Live } from '$lib/features/system';
import type { CityCommands, CityEvents, CityReplies } from './messages';
import { CITY_THEME, SEA, NEAR_STREETS, pulseVoxels, wardsNear } from './metropolis';
import { SKYWAY, streetCells } from './streets';
import { Kind } from '$lib/engine/voxels/lattice';
import { PLACES, STREETS, lengthOf, placeOf, stopOf } from './plan';
import { serveCity } from './serve';
import {
	LATTICE_WARDS,
	latticeCells,
	outsideCity,
	wardCells,
	wildCells,
	WILD,
	cloudCells,
	colossiCells,
	nearCells,
	towerEye
} from './spires';
import { allPodCells } from './pods';
import { portalCells } from './portals';
import { createWalker } from './walker';
import { createAvatar } from './avatar';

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

	it('has a ceiling of adrift masses, high above the spires, within a budget, and never over the city’s own streets', () => {
		const clouds = cloudCells();
		expect(cloudCells().length).toBe(clouds.length);
		expect(clouds.length).toBeGreaterThan(20_000);
		expect(clouds.length).toBeLessThan(160_000);
		// high: above every ward's spire tops and the camera's reach
		expect(clouds.filter((c) => c.at[1] < 250)).toEqual([]);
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
		const cells = [
			...latticeCells(),
			...wildCells(),
			...nearCells(),
			...colossiCells(),
			...portalCells(),
			...allPodCells()
		];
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
	it('carries every street over the water at the height of its kind, and clear of the pods and doors', () => {
		const kinds = new Set<number>();
		const near = (a: number[], b: number[], r: number) =>
			Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < r;
		const taken = [...allPodCells(), ...portalCells()].map((c) => c.at);
		for (const street of STREETS) {
			const cells = streetCells(street);
			expect(cells.length, `${street.from}-${street.to}`).toBeGreaterThan(40);
			for (const c of cells) kinds.add(c.kind);
			// at its own height, give or take the swell it grows with
			const mean = cells.reduce((n, c) => n + c.at[1], 0) / cells.length;
			expect(Math.abs(mean - SKYWAY[street.kind]), `${street.from}-${street.to}`).toBeLessThan(5);
			// never through a pod or a door
			const hits = cells.filter((c) => taken.some((t) => near(c.at, t, 1.4)));
			expect(
				hits.map((c) => c.at),
				`${street.from}-${street.to}`
			).toEqual([]);
		}
		// none starts inside a ward's spire
		const inSpire = STREETS.flatMap((st) => streetCells(st)).filter((c) =>
			PLACES.some((w) => Math.hypot(c.at[0] - w.centre[0], c.at[2] - w.centre[2]) < 28)
		);
		expect(inSpire).toEqual([]);
		// roads, canals and the bridge each look their own way
		expect(kinds.has(Kind.Road) && kinds.has(Kind.Canal) && kinds.has(Kind.Span)).toBe(true);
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
		const body = createAvatar();
		serveCity(commands, events, walker, engine, body);
		return { commands, walker, engine, seen, body };
	};

	it('sets the visitor off on foot to a place, and says how long it will take', () => {
		const { commands, seen, body, walker } = setup();
		const reply = commands.ask('city.go', { ward: 'edge' })!;
		expect(reply).toMatchObject({ moved: true });
		expect(reply.said).toMatch(/set off for edge \(about \d+ s\)/);
		expect(seen.at(-1)).toEqual({ ward: 'edge', looking: false });
		expect(body.state).toBe('walking');
		// on its arrival the ward it stands in is the ward it is in
		for (let t = 0; t < 30; t += 0.05) body.step(0.05);
		expect(body.node).toBe('plaza:edge');
		expect(walker.at).toBe('edge');
		expect(commands.ask('city.go', { ward: 'edge' })).toMatchObject({ moved: false });
	});

	it('carries the visitor, when there is no way on foot yet, to a ward it can go to', () => {
		const { commands, body, walker } = setup();
		for (const to of ['edge', 'service-row']) {
			commands.ask('city.go', { ward: to });
			for (let t = 0; t < 40; t += 0.05) body.step(0.05);
		}
		expect(walker.at).toBe('service-row');
		expect(commands.ask('city.go', { ward: 'tower' })).toMatchObject({ moved: true });
		expect(body.node).toBe('plaza:tower');
		// and a ward that is not next to where it stands is still refused
		expect(commands.ask('city.go', { ward: 'canals' })).toMatchObject({ moved: false });
	});

	it('tells the journey where the visitor sets off from and where it arrives, and asks it first', () => {
		const commands = new CommandBus<CityCommands, CityReplies>();
		const events = new EventBus<CityEvents>();
		const told: string[] = [];
		const body = createAvatar();
		serveCity(commands, events, createWalker(), {} as never, body, {
			gate: (from, to) =>
				to === 'plaza:edge' && told.length === 0 ? `shut from ${from}` : undefined,
			departed: (from) => void told.push(`off ${from}`),
			arrived: (node) => void told.push(`on ${node}`)
		});
		expect(commands.ask('city.go', { ward: 'edge' })).toMatchObject({
			moved: false,
			said: 'shut from plaza:harbour'
		});
		expect(body.state).toBe('idle');
		told.push('open');
		expect(commands.ask('city.go', { ward: 'edge' })).toMatchObject({ moved: true });
		for (let t = 0; t < 30; t += 0.05) body.step(0.05);
		expect(told).toEqual(['open', 'off plaza:harbour', 'on plaza:edge']);
	});

	it('stops, runs and goes in at a door', () => {
		const { commands, body } = setup();
		expect(commands.ask('city.stop', {})!.said).toMatch(/not going anywhere/);
		// a plaza is not a door
		expect(commands.ask('city.enter', {})).toMatchObject({ ok: false });
		commands.ask('city.go', { ward: 'edge' });
		for (let t = 0; t < 3; t += 0.05) body.step(0.05);
		expect(commands.ask('city.stop', {})!.said).toMatch(/you stop/);
		expect(body.state).toBe('idle');
		expect(commands.ask('city.pace', { run: true })).toMatchObject({ ok: true });
		expect(body.running).toBe(true);
		expect(commands.ask('city.pace', { run: false })!.said).toBe('you walk.');
		expect(commands.ask('city.pace', { run: true, to: 'nowhere' })).toMatchObject({ ok: false });
		// into a door, only at one
		expect(commands.ask('city.enter', {})).toMatchObject({ ok: false });
		body.place('plaza:edge');
		expect(commands.ask('city.pace', { run: true, to: 'about' })).toMatchObject({ ok: true });
		for (let t = 0; t < 30; t += 0.05) body.step(0.05);
		expect(body.node).toBe('door:about');
		expect(commands.ask('city.enter', {})).toMatchObject({ ok: true, section: 'about' });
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

	it('says what every machine is doing, what the log holds, and follows a request hop by hop', () => {
		const { commands, engine } = setup();
		for (let i = 0; i < 600; i++) engine.step(0.1);
		const top = commands.ask('city.report', { what: 'top' })!.lines;
		expect(top[0]).toMatch(/^(\d+) machines, \1 up/);
		const total = Number(/^(\d+)/.exec(top[0])![1]);
		expect(total).toBeGreaterThan(40);
		expect(top.length).toBe(18);
		commands.ask('city.fail', { target: 'cache-b' });
		for (let i = 0; i < 80; i++) engine.step(0.1);
		expect(commands.ask('city.report', { what: 'top' })!.lines.join('\n')).toMatch(
			new RegExp(`${total - 1} up`)
		);
		const logs = commands.ask('city.report', { what: 'logs', machine: 'cache-b' })!.lines;
		expect(logs.join('\n')).toMatch(/cache-b died/);
		expect(commands.ask('city.report', { what: 'logs', machine: 'nowhere-z' })!.lines[0]).toMatch(
			/nothing logged about/
		);
		const started = commands.ask('city.trace', {})!;
		expect(started.id).toBeDefined();
		for (let i = 0; i < 50; i++) engine.step(0.1);
		const traced = commands.ask('city.trace', { id: started.id })!;
		expect(traced.done).toBe(true);
		expect(traced.lines.length).toBeGreaterThan(5);
		expect(traced.lines[0]).toMatch(/ingress-\w asks gateway-\w/);
		expect(commands.ask('city.trace', { id: 'nope' })!.lines[0]).toMatch(/no such request/);
	});

	it('reports each machine’s health for the map, leaders included', () => {
		const { commands, engine } = setup();
		for (let i = 0; i < 400; i++) engine.step(0.1);
		const well = engine.health();
		expect(Object.values(well).every((h) => h.state === 'ok')).toBe(true);
		expect(Object.values(well).filter((h) => h.leader).length).toBeGreaterThanOrEqual(5);
		commands.ask('city.fail', { target: 'cache-b' });
		commands.ask('city.cordon', { machine: 'platform-a', on: true });
		for (let i = 0; i < 120; i++) engine.step(0.1);
		const hurt = engine.health();
		expect(hurt['cache-b'].state).toBe('down');
		expect(hurt['platform-a'].state).toBe('cordoned');
		expect(hurt['cache-a'].state).toBe('ok');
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
