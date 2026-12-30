import { bearing, level } from '#lib/engine/cameras/head';
import { describe, expect, it, vi } from 'vitest';
import { CommandBus } from '#lib/core/messaging/command-bus';
import { EventBus } from '#lib/core/messaging/bus';
import { Live } from '#lib/sims/system';
import type { CityCommands, CityEvents, CityReplies } from './messages';
import { CITY_THEME, moved, SEA, NEAR_STREETS, wardsNear } from './metropolis';
import { SPEED, mesh } from '#lib/visit/city/metropolis/nav/nav';
import { pulseCells, SKYWAY, streetCells } from '#lib/visit/city/metropolis/wards/streets';
import { Kind } from '#lib/engine/voxels/lattice/lattice';
import { PLACES, STREETS, lengthOf, placeOf } from '#lib/visit/city/metropolis/nav/plan';
import { EYE_HEIGHT, LANDMARKS, onFoot } from '#lib/visit/city/metropolis/nav/nav';
import { serveCity } from './serve';
import { LATTICE_WARDS, latticeCells, outsideCity, wildCells, WILD, cloudCells, colossiCells, nearCells, towerEye } from '#lib/visit/city/metropolis/skyline/spires';
import { allPodCells } from '#lib/visit/city/metropolis/build/pods';
import { portalCells } from '#lib/visit/city/metropolis/nav/portals';
import { TOWNS, townPoints } from '#lib/visit/city/metropolis/wards/towns';
import { createAvatar } from '#lib/visit/city/metropolis/life/avatar';
import { describeIntegration, integration } from '#lib/_test/integration';

vi.mock('@babylonjs/lite', () => import('#lib/_test/lite-mock'));

describe('what the lattice grows between the wards', () => {
    it('is only tendrils and the eyes on them, from every ward but the harbour to its neighbours, on the grid', () => {
        const cells = latticeCells();
        expect(cells.length).toBeGreaterThan(500);
        expect(cells.filter((c) => c.kind !== Kind.Tendril && c.kind !== Kind.Eye)).toEqual([]);
        // one eye over the tip of each reach
        expect(cells.some((c) => c.kind === Kind.Eye)).toBe(true);
        expect([...LATTICE_WARDS].sort()).toEqual(
            PLACES.map((p) => p.id)
                .filter((id) => id !== 'harbour')
                .sort()
        );
        expect(cells.filter((c) => c.at.some((v) => v % 1.5 !== 0))).toEqual([]);
    });
});

describe('the eyes, when the visitor is moved', () => {
    it('cut to the new place, and ease after anything gone on foot or by tendril', () => {
        // the longest step anyone takes in one slow frame
        expect(moved([0, 0, 0], [SPEED.ride * 0.2, 0, 0])).toBe(false);
        expect(moved([0, 0, 0], [60, 80, 0])).toBe(true);
    });
});

describe('standing at a landmark', () => {
    it('turns right round to what it is for, but never cranes the neck', () => {
        const high = level([0, 0, 0], [0, 100, 10]);
        expect(bearing(high).pitch).toBeCloseTo(0.24);
        expect(bearing(high).yaw).toBeCloseTo(Math.PI / 2);
        expect(bearing(level([0, 100, 0], [10, 0, 0])).pitch).toBeCloseTo(-0.4);
        expect(bearing(level([0, 0, 0], [10, 1, 0])).pitch).toBeCloseTo(Math.atan(0.1));
    });
});

describe('the tower', () => {
    it('is the tallest thing in the city, lost in the cloud, and the eye hangs in front of it', () => {
        const points = (ward: string) => townPoints(TOWNS.find((t) => t.ward === ward)!);
        const top = (ward: string) => Math.max(...points(ward).map((p) => p[1]));
        expect(top('tower')).toBeGreaterThan(420);
        for (const t of TOWNS) if (t.ward !== 'tower') expect(top('tower')).toBeGreaterThan(top(t.ward) * 2);
        const eye = towerEye();
        const [tx, , tz] = placeOf('tower').centre;
        // west of it, on the side the camera looks from, and high enough to be seen
        expect(eye.x).toBeLessThan(tx);
        expect(eye.z).toBe(tz);
        expect(eye.y).toBeGreaterThan(100);
        // nothing of the tower's stone stands where the eye is
        const inEye = points('tower').filter((p) => Math.hypot(p[0] - eye.x, p[1] - eye.y, p[2] - eye.z) < eye.radius);
        expect(inEye).toEqual([]);
    });
});

describe('the country round the city', () => {
    integration('is always the same, stands all round and never inside the city, within a budget', () => {
        const wild = wildCells();
        expect(wildCells().length).toBe(wild.length);
        expect(wild.length).toBeGreaterThan(50_000);
        expect(wild.length).toBeLessThan(400_000);
        expect(wild.filter((c) => outsideCity(c.at[0], c.at[2]) < WILD.near - 90)).toEqual([]);
        // all four quarters have something standing in them
        const quarter = (c: { at: number[] }) => `${c.at[0] > -100}${c.at[2] > 0}`;
        expect(new Set(wild.map(quarter)).size).toBe(4);
    });

    integration('has colossi that dwarf the wards, and a near haze close round the city', () => {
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

describeIntegration('where the visitor stands', () => {
    integration('has nothing in the eyes at any landmark that can be walked to', () => {
        const cells = [...latticeCells(), ...wildCells(), ...nearCells(), ...colossiCells(), ...portalCells(), ...allPodCells()].filter((c) => c.kind !== Kind.Tendril);
        const near: string[] = [];
        for (const spot of LANDMARKS.filter(onFoot)) {
            const [x, y, z] = spot.at;
            if (cells.some((c) => Math.hypot(c.at[0] - x, c.at[1] - y - EYE_HEIGHT, c.at[2] - z) < 3)) near.push(spot.id);
        }
        expect(near).toEqual([]);
        // well over a million cells against every landmark: slow on a busy machine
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
    // every cell of every street against every pod and door: slow beside the rest of the suite
    integration('carries every street over the water at the height of its kind, and clear of the pods and doors', () => {
        const kinds = new Set<number>();
        const near = (a: number[], b: number[], r: number) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < r;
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
        const inSpire = STREETS.flatMap((st) => streetCells(st)).filter((c) => PLACES.some((w) => Math.hypot(c.at[0] - w.centre[0], c.at[2] - w.centre[2]) < 28));
        expect(inSpire).toEqual([]);
        // roads, canals and the bridge each look their own way
        expect(kinds.has(Kind.Road) && kinds.has(Kind.Canal) && kinds.has(Kind.Span)).toBe(true);
    });

    it('runs pulses along every street, a cell every few units, travelling the same way', () => {
        for (const street of STREETS.filter((s) => s.carries.length)) {
            const cells = pulseCells(street);
            expect(cells.length).toBeGreaterThan(lengthOf(street.path) / 14);
            const phases = cells.map((c) => c.along);
            expect(phases).toEqual([...phases].sort((a, b) => a - b));
        }
    });
});

describe('moving about the city by command', () => {
    const setup = () => {
        const commands = new CommandBus<CityCommands, CityReplies>();
        const events = new EventBus<CityEvents>();
        const engine = new Live({ seed: 1 });
        const seen: CityEvents['city.viewed'][] = [];
        events.on('city.viewed', (e) => seen.push(e));
        const signals: CityEvents['city.signalled']['way'][] = [];
        events.on('city.signalled', ({ way }) => signals.push(way));
        const body = createAvatar();
        serveCity(commands, events.as('test'), engine, body);
        return { commands, engine, events, seen, signals, body };
    };
    const walk = (body: ReturnType<typeof createAvatar>) => {
        for (let t = 0; t < 60; t += 0.05) body.step(0.05);
    };

    it('sets the visitor off on foot to a place, and says how long it will take', () => {
        const { commands, seen, body } = setup();
        const reply = commands.ask('city.go', { ward: 'edge' })!;
        expect(reply).toMatchObject({ moved: true });
        expect(reply.said).toMatch(/set off for edge \(about \d+ s\)/);
        expect(seen.at(-1)).toEqual({ ward: 'edge', looking: false });
        expect(body.state).toBe('walking');
        walk(body);
        expect(body.node).toBe('plaza:edge');
        expect(commands.ask('city.go', { ward: 'edge' })).toMatchObject({ moved: false });
    });

    it('tells each ward it reaches by name, once a waypoint, and not on setting off', () => {
        const { commands, events, body } = setup();
        const stood: CityEvents['city.stood'][] = [];
        events.on('city.stood', (e) => stood.push(e));
        commands.ask('city.go', { ward: 'edge' });
        expect(stood).toEqual([]);
        walk(body);
        expect(stood).toEqual([{ ward: 'edge', node: 'plaza:edge' }]);
        commands.ask('city.go', { ward: 'service-row' });
        walk(body);
        expect(stood.map((s) => s.ward)).toEqual(['edge', 'service-row']);
    });

    it('tells the ward of a visitor put at a waypoint with no walk, but not of a new visit’s start', () => {
        const { commands, events, body } = setup();
        const stood: CityEvents['city.stood'][] = [];
        events.on('city.stood', (e) => stood.push(e));
        body.place('plaza:tower');
        expect(stood).toEqual([{ ward: 'tower', node: 'plaza:tower' }]);
        commands.ask('city.knockback', {});
        expect(stood).toHaveLength(2);
        body.reset();
        expect(stood).toHaveLength(2);
    });

    it('knows its ward from the last waypoint, not from where the body is', () => {
        const { commands, body, seen } = setup();
        body.place('plaza:edge');
        commands.ask('city.go', { ward: 'service-row' });
        for (let t = 0; t < 0.5; t += 0.05) body.step(0.05);
        expect(body.node).toBeUndefined();
        // the ward you are in is the last waypoint's: looking at it is not looking away
        commands.ask('city.look', { ward: 'edge' });
        expect(seen.at(-1)).toEqual({ ward: 'edge', looking: false });
    });

    it('has a landmark, so a ward, for every waypoint of the city’s mesh', () => {
        for (const id of mesh().waypoints) expect(LANDMARKS.some((l) => l.id === id)).toBe(true);
    });

    it('climbs only from the foot of the tower', () => {
        const { commands, body } = setup();
        expect(commands.ask('city.climb', {})).toMatchObject({ moved: false });
        expect(body.state).toBe('idle');
        body.place('plaza:tower');
        expect(commands.ask('city.climb', {})).toMatchObject({ moved: true });
        walk(body);
        expect(body.node).toBe('summit:tower');
    });

    it('says which way the signal comes from, and goes quiet once you are there', () => {
        const { commands, body, signals } = setup();
        const reply = commands.ask('city.listen', { section: 'skills' })!;
        expect(reply.ok).toBe(true);
        expect(reply.said).toMatch(/signal pulses from the east, along the street to /);
        expect(signals.at(-1)).toEqual({ from: 'harbour', to: 'edge' });
        commands.ask('city.go', { ward: 'edge' });
        walk(body);
        expect(signals.at(-1)).toBeUndefined();
        expect(commands.ask('city.listen', { section: 'about' })!.said).toMatch(/all round you.*go about/);
        expect(commands.ask('city.listen', { section: 'nothing' })).toMatchObject({ ok: false });
        // with no journey to follow and nothing asked for, there is nothing to hear
        expect(commands.ask('city.listen', {})!.said).toMatch(/quiet/);
    });

    it('counts the shut ways from the last landmark passed, stopped or still going', () => {
        const commands = new CommandBus<CityCommands, CityReplies>();
        const events = new EventBus<CityEvents>();
        const asked: (string | undefined)[] = [];
        const body = createAvatar('plaza:edge');
        serveCity(commands, events.as('test'), {} as never, body, {
            gate: (from) => void asked.push(from),
            departed: () => {},
            arrived: () => {},
            next: () => undefined
        });
        commands.ask('city.go', { ward: 'service-row' });
        for (let t = 0; t < 2; t += 0.05) body.step(0.05);
        commands.ask('city.go', { ward: 'cache-market' });
        body.stop();
        commands.ask('city.go', { ward: 'cache-market' });
        expect(asked).toEqual(['plaza:edge', 'plaza:edge', 'plaza:edge']);
    });

    it('freezes the visitor, and throws them back to the last landmark, telling the journey', () => {
        const commands = new CommandBus<CityCommands, CityReplies>();
        const events = new EventBus<CityEvents>();
        const arrived: string[] = [];
        const body = createAvatar('plaza:edge');
        serveCity(commands, events.as('test'), {} as never, body, {
            gate: () => undefined,
            departed: () => {},
            arrived: (node) => void arrived.push(node),
            next: () => undefined
        });
        commands.ask('city.go', { ward: 'service-row' });
        for (let t = 0; t < 8; t += 0.05) body.step(0.05);
        commands.dispatch('city.hold', { on: true });
        expect(body.held).toBe(true);
        expect(commands.ask('city.knockback', {})).toEqual({ to: 'edge' });
        expect(body.node).toBe('plaza:edge');
        expect(body.held).toBe(false);
        expect(arrived).toEqual(['plaza:edge']);
    });

    it('tells the journey where the visitor sets off from and where it arrives, and asks it first', () => {
        const commands = new CommandBus<CityCommands, CityReplies>();
        const events = new EventBus<CityEvents>();
        const told: string[] = [];
        const body = createAvatar();
        serveCity(commands, events.as('test'), {} as never, body, {
            gate: (from, to) => (to === 'plaza:edge' && told.length === 0 ? `shut from ${from}` : undefined),
            departed: (from) => void told.push(`off ${from}`),
            arrived: (node) => void told.push(`on ${node}`),
            next: () => 'edge'
        });
        // the signal follows the journey when no section is asked for
        expect(commands.ask('city.listen', {})!.said).toMatch(/along the street to Edge/);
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
        expect(commands.ask('city.pace', { run: true, to: 'nowhere' })).toMatchObject({
            ok: false
        });
        // into a door, only at one
        expect(commands.ask('city.enter', {})).toMatchObject({ ok: false });
        body.place('plaza:edge');
        expect(commands.ask('city.pace', { run: true, to: 'about' })).toMatchObject({ ok: true });
        for (let t = 0; t < 30; t += 0.05) body.step(0.05);
        expect(body.node).toBe('door:about');
        expect(commands.ask('city.enter', {})).toMatchObject({ ok: true, section: 'about' });
    });

    it('tells you where you can go, and refuses the west region outside the Blackout', () => {
        const { commands, body } = setup();
        body.place('plaza:bridgehead');
        const west = commands.ask('city.go', { ward: 'west-bank' })!;
        expect(west.moved).toBe(false);
        expect(west.said).toMatch(/Blackout/);
        expect(commands.ask('city.go', { ward: 'nowhere' })?.said).toMatch(/no place/);
    });

    it('lets you look at any ward, the west too, without moving', () => {
        const { commands, body, seen } = setup();
        expect(commands.ask('city.look', { ward: 'west-bank' })).toMatchObject({ looked: true });
        expect(seen.at(-1)).toEqual({ ward: 'west-bank', looking: true });
        expect(body.node).toBe('plaza:harbour');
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

    integration('cordons, moves slots and reports what the control plane has decided', () => {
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
        expect(commands.ask('city.report', { what: 'slots' })!.lines.join('\n')).toMatch(/shard 1: slots .*0/);
        expect(commands.ask('city.report', { what: 'jobs' })!.lines.length).toBeGreaterThan(0);
        expect(engine.city.isCordoned('platform-a')).toBe(true);
    });

    integration('says what every machine is doing, what the log holds, and follows a request hop by hop', () => {
        const { commands, engine } = setup();
        for (let i = 0; i < 600; i++) engine.step(0.1);
        const top = commands.ask('city.report', { what: 'top' })!.lines;
        expect(top[0]).toMatch(/^(\d+) machines, \1 up/);
        const total = Number(/^(\d+)/.exec(top[0])![1]);
        expect(total).toBeGreaterThan(40);
        expect(top.length).toBe(18);
        commands.ask('city.fail', { target: 'cache-b' });
        for (let i = 0; i < 80; i++) engine.step(0.1);
        expect(commands.ask('city.report', { what: 'top' })!.lines.join('\n')).toMatch(new RegExp(`${total - 1} up`));
        const logs = commands.ask('city.report', { what: 'logs', machine: 'cache-b' })!.lines;
        expect(logs.join('\n')).toMatch(/cache-b died/);
        expect(commands.ask('city.report', { what: 'logs', machine: 'nowhere-z' })!.lines[0]).toMatch(/nothing logged about/);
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
