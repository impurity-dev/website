/**
 * The city as a system, written down once: regions, zones, wards, machines, services and the
 * links between them. The map is drawn from this, and the checks in `topology.test.ts` hold
 * it to what a robust system promises (every quorum spans three zones; every street carries a
 * real dependency; every section's building can be walked to). Pure data, no rendering.
 *
 * Two kinds of grouping cross each other, as in real life: a ward is a piece of the city
 * (a job: the edge, the ledger), a zone is a failure domain (power, network) that runs
 * through every ward. Losing a zone hurts every ward and destroys none.
 */
import { isSectionId, type SectionId } from '#lib/content/locations';
import { Registry } from '#lib/core/lifecycle/registry';
import { DESTINATIONS, HUB_ID } from '#lib/content/locations';

type Region = 'east' | 'west';
/** Failure domains. The west region is a single one. */
export type Zone = 'a' | 'b' | 'c' | 'w';
export const EAST_ZONES = ['a', 'b', 'c'] as const satisfies readonly Zone[];

export type WardId = 'harbour' | 'edge' | 'service-row' | 'cache-market' | 'ledger-quarter' | 'canals' | 'derived-yards' | 'tower' | 'bridgehead' | 'west-bank';

export type Ward = {
    id: WardId;
    name: string;
    region: Region;
    /** What the ward is, in the system. */
    role: string;
    /** Place on the map's grid (column, row). */
    at: readonly [number, number];
};

export const WARDS: readonly Ward[] = [
    { id: 'harbour', name: 'Harbour', region: 'east', role: 'where clients arrive', at: [0, 1] },
    { id: 'edge', name: 'Edge', region: 'east', role: 'ingress, limits, identity', at: [1, 1] },
    {
        id: 'service-row',
        name: 'Service Row',
        region: 'east',
        role: 'gateway and APIs',
        at: [2, 1]
    },
    { id: 'cache-market', name: 'Cache Market', region: 'east', role: 'hot keys', at: [3, 1] },
    {
        id: 'ledger-quarter',
        name: 'Ledger Quarter',
        region: 'east',
        role: 'sharded database, a leader and two followers each',
        at: [4, 1]
    },
    {
        id: 'canals',
        name: 'The Canals',
        region: 'east',
        role: 'partitioned log, consumers, dead letters',
        at: [4, 2]
    },
    {
        id: 'derived-yards',
        name: 'Derived Yards',
        region: 'east',
        role: 'graph, search, batch: all rebuilt from the log',
        at: [5, 2]
    },
    {
        id: 'tower',
        name: 'The Tower',
        region: 'east',
        role: 'control plane: consensus store, scheduler, controllers',
        at: [2, 0]
    },
    {
        id: 'bridgehead',
        name: 'Bridgehead',
        region: 'east',
        role: 'the line out to the west region',
        at: [5, 1]
    },
    {
        id: 'west-bank',
        name: 'West Region',
        region: 'west',
        role: 'a replica, seen across the water',
        at: [6, 1]
    }
];

type ServiceKind =
    /** Holds nothing; any instance will do. */
    | 'stateless'
    | 'cache'
    /** Single-leader replicated shards. */
    | 'database'
    /** Replicated partitioned log. */
    | 'log'
    /** Rebuilt from the log. */
    | 'derived'
    /** Reads the log and applies it. */
    | 'consumer'
    /** Consensus store and what runs on it. */
    | 'control'
    /** A copy kept in another region. */
    | 'replica';

export type ServiceId = 'ingress' | 'registry' | 'gateway' | 'platform' | 'cache' | 'ledger' | 'log' | 'consumers' | 'graph' | 'search' | 'batch' | 'relay' | 'control' | 'mirror';

export type Service = {
    id: ServiceId;
    name: string;
    ward: WardId;
    kind: ServiceKind;
    /** What it calls or reads: each is a street, canal or bridge. */
    needs: readonly ServiceId[];
    /** Instances that must agree, so each member must be in another zone. */
    quorum?: boolean;
    /** How many shards, if it has any (each its own group of instances). */
    shards?: number;
};

export const SERVICES: readonly Service[] = [
    {
        id: 'ingress',
        name: 'ingress',
        ward: 'edge',
        kind: 'stateless',
        needs: ['gateway', 'registry']
    },
    { id: 'registry', name: 'registry', ward: 'edge', kind: 'stateless', needs: ['cache'] },
    {
        id: 'gateway',
        name: 'gateway',
        ward: 'service-row',
        kind: 'stateless',
        needs: ['platform', 'cache']
    },
    {
        id: 'platform',
        name: 'platform',
        ward: 'service-row',
        kind: 'stateless',
        needs: ['cache', 'ledger']
    },
    { id: 'cache', name: 'cache', ward: 'cache-market', kind: 'cache', needs: ['ledger'] },
    {
        id: 'ledger',
        name: 'ledger',
        ward: 'ledger-quarter',
        kind: 'database',
        needs: ['log'],
        quorum: true,
        shards: 3
    },
    {
        id: 'log',
        name: 'event log',
        ward: 'canals',
        kind: 'log',
        needs: ['relay'],
        quorum: true
    },
    {
        id: 'consumers',
        name: 'consumers',
        ward: 'canals',
        kind: 'consumer',
        needs: ['log', 'graph', 'search']
    },
    { id: 'graph', name: 'graph', ward: 'derived-yards', kind: 'derived', needs: [] },
    { id: 'search', name: 'search', ward: 'derived-yards', kind: 'derived', needs: [] },
    { id: 'batch', name: 'batch', ward: 'derived-yards', kind: 'derived', needs: ['log'] },
    { id: 'relay', name: 'relay', ward: 'bridgehead', kind: 'stateless', needs: ['mirror'] },
    {
        id: 'control',
        name: 'control plane',
        ward: 'tower',
        kind: 'control',
        needs: [],
        quorum: true
    },
    { id: 'mirror', name: 'mirror', ward: 'west-bank', kind: 'replica', needs: [] }
];

export type StateMachineId = string;

export type StateMachine = {
    id: StateMachineId;
    service: ServiceId;
    ward: WardId;
    zone: Zone;
    /** Which shard, for a service that has them. */
    shard?: number;
    /** The résumé section this building is. */
    section?: string;
};

/** The building each section lives in, and what that building is called. */
export const BUILDINGS: Readonly<Record<SectionId, { name: string; machine: StateMachineId; why: string }>> = {
    about: {
        name: 'The Registry',
        machine: 'registry-a',
        why: 'where identity is resolved'
    },
    skills: {
        name: 'The Platform Works',
        machine: 'platform-a',
        why: 'capabilities run as services'
    },
    experience: {
        name: 'The Ledger Archive',
        machine: 'ledger-0a',
        why: 'an append-only record, in order'
    },
    projects: {
        name: 'The Derived Yards',
        machine: 'graph-a',
        why: 'the knowledge graph and replay are derived data'
    },
    contact: {
        name: 'The Relay',
        machine: 'relay-a',
        why: 'the line out, at the bridge to the other region'
    }
};

const SECTION_OF = new Map(Object.entries(BUILDINGS).map(([section, { machine }]) => [machine, section]));

const build = (): StateMachine[] => {
    const machines: StateMachine[] = [];
    for (const service of SERVICES) {
        if (service.id === 'mirror') {
            // one replica per west zone: there is just the one
            machines.push({ id: 'mirror-w', service: 'mirror', ward: service.ward, zone: 'w' });
            continue;
        }
        const shards = service.shards ?? 1;
        for (let shard = 0; shard < shards; shard++) {
            for (const zone of EAST_ZONES) {
                const id = service.shards ? `${service.id}-${shard}${zone}` : `${service.id}-${zone}`;
                machines.push({
                    id,
                    service: service.id,
                    ward: service.ward,
                    zone,
                    shard: service.shards ? shard : undefined,
                    section: SECTION_OF.get(id)
                });
            }
        }
    }
    return machines;
};

export const MACHINES: readonly StateMachine[] = build();

export type LinkKind =
    /** A request's way: a street. */
    | 'street'
    /** The log carrying messages: a canal. */
    | 'canal'
    /** A database writing to the log by an outbox, so a write and its message agree. */
    | 'outbox'
    /** Between regions: a bridge, which can be cut. */
    | 'bridge';

/** One way in the city. Each must carry a dependency, and each dependency has one. */
export type Link = { from: ServiceId; to: ServiceId; kind: LinkKind };

export const LINKS: readonly Link[] = [
    { from: 'ingress', to: 'gateway', kind: 'street' },
    { from: 'ingress', to: 'registry', kind: 'street' },
    { from: 'registry', to: 'cache', kind: 'street' },
    { from: 'gateway', to: 'platform', kind: 'street' },
    { from: 'gateway', to: 'cache', kind: 'street' },
    { from: 'platform', to: 'cache', kind: 'street' },
    { from: 'platform', to: 'ledger', kind: 'street' },
    { from: 'cache', to: 'ledger', kind: 'street' },
    { from: 'ledger', to: 'log', kind: 'outbox' },
    { from: 'log', to: 'relay', kind: 'canal' },
    { from: 'consumers', to: 'log', kind: 'canal' },
    { from: 'consumers', to: 'graph', kind: 'street' },
    { from: 'consumers', to: 'search', kind: 'street' },
    { from: 'batch', to: 'log', kind: 'canal' },
    { from: 'relay', to: 'mirror', kind: 'bridge' }
];

/** A way on foot between two wards. */
export type Walk = {
    between: readonly [WardId, WardId];
    /** Only in the Blackout: the west region is seen across the water, not visited. */
    blackoutOnly?: boolean;
};

export const WALKS: readonly Walk[] = [
    { between: ['harbour', 'edge'] },
    { between: ['edge', 'service-row'] },
    { between: ['service-row', 'cache-market'] },
    { between: ['service-row', 'tower'] },
    { between: ['cache-market', 'ledger-quarter'] },
    { between: ['ledger-quarter', 'canals'] },
    { between: ['canals', 'derived-yards'] },
    { between: ['canals', 'bridgehead'] },
    { between: ['bridgehead', 'west-bank'], blackoutOnly: true }
];

export const ward = (id: WardId) => WARDS.find((w) => w.id === id)!;
export const service = (id: ServiceId) => SERVICES.find((s) => s.id === id)!;
export const machine = (id: StateMachineId) => MACHINES.find((m) => m.id === id)!;

/** The wards to be walked between, in the order of the first visit: a request's journey. */
export const JOURNEY: readonly WardId[] = ['harbour', 'edge', 'service-row', 'cache-market', 'ledger-quarter', 'canals', 'derived-yards', 'bridgehead'];

/** Groups of machines that must agree: one per shard, and one for each other quorum service. */
export const quorums = (): { id: string; service: ServiceId; members: StateMachine[] }[] => {
    const groups = new Registry<StateMachine[]>({ what: 'quorum' });
    for (const m of MACHINES) {
        if (!service(m.service).quorum) continue;
        const id = m.shard === undefined ? m.service : `${m.service}-${m.shard}`;
        groups.ensure(id, () => []).push(m);
    }
    return [...groups].map(([id, members]) => ({ id, service: members[0].service, members }));
};

/** Wards reachable on foot from `start`, never crossing to the west unless `blackout`. */
export const reachable = (start: WardId, blackout = false): Set<WardId> => {
    const seen = new Set<WardId>([start]);
    const queue: WardId[] = [start];
    while (queue.length) {
        const here = queue.shift()!;
        for (const walk of WALKS) {
            if (walk.blackoutOnly && !blackout) continue;
            const [a, b] = walk.between;
            const next = a === here ? b : b === here ? a : undefined;
            if (next && !seen.has(next)) {
                seen.add(next);
                queue.push(next);
            }
        }
    }
    return seen;
};

/** The wards on foot from `from`, never crossing to the west unless `blackout`. */
export const neighbours = (from: WardId, blackout = false): WardId[] =>
    WALKS.filter((w) => (blackout || !w.blackoutOnly) && w.between.includes(from)).map((w) => w.between.find((id) => id !== from)!);

/** A ward by its id or its name, in any case ("the tower" and "tower" both work). */
export const findWard = (name: string): Ward | undefined => {
    const wanted = name.toLowerCase().replace(/^the /, '');
    return WARDS.find((w) => w.id === wanted || w.name.toLowerCase().replace(/^the /, '') === wanted);
};

/** The wards to walk through from `from` to `to`, fewest streets first, `from` not included. */
export const wayTo = (from: WardId, to: WardId, blackout = false): WardId[] | undefined => {
    const came = new Map<WardId, WardId | undefined>([[from, undefined]]);
    const queue: WardId[] = [from];
    while (queue.length) {
        const here = queue.shift()!;
        if (here === to) break;
        for (const next of neighbours(here, blackout)) {
            if (came.has(next)) continue;
            came.set(next, here);
            queue.push(next);
        }
    }
    if (!came.has(to)) return undefined;
    const way: WardId[] = [];
    for (let at: WardId | undefined = to; at && at !== from; at = came.get(at)) way.unshift(at);
    return way;
};

export type Compass = 'north' | 'south' | 'east' | 'west';

/** Which way `to` lies from `from` on the city's grid: east along the road, north up the page. */
export const compass = (from: WardId, to: WardId): Compass => {
    const [a, b] = [ward(from).at, ward(to).at];
    const [dx, dy] = [b[0] - a[0], b[1] - a[1]];
    if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? 'east' : 'west';
    return dy < 0 ? 'north' : 'south';
};

/** The ward a visitor standing at `place` is in: the hub is the harbour. */
export const wardOf = (place: string): WardId | undefined => {
    if (place === HUB_ID) return 'harbour';
    const building = isSectionId(place) ? BUILDINGS[place] : undefined;
    return building ? machine(building.machine).ward : undefined;
};

export const SECTIONS = DESTINATIONS.map((d) => d.id);
