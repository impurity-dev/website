/** Questions asked of the city by both views and by the shell. Only reading. */
import { Registry } from '#lib/core/lifecycle/registry';
import { MACHINES, service } from '#lib/sims/topology';
import { Control, Derived, EventLog, Ledger, NODE_CPU, Pump, type City } from '#lib/sims/system';

/** The objective: a write is visible in the graph within this, for this share of writes. */
export const OBJECTIVE = { ms: 1500, target: 0.99 } as const;

const MACHINE_IDS = new Set(MACHINES.map((m) => m.id));
export const isMachine = (id: string) => MACHINE_IDS.has(id);

const seconds = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

/** A machine's vital facts, as name and value. */
export const describeMachine = (city: City, id: string): [string, string][] => {
    const m = MACHINES.find((x) => x.id === id);
    if (!m) return [];
    const { world } = city;
    const up = world.isUp(id);
    const status = world.network.status.get(id)!;
    const facts: [string, string][] = [
        ['service', service(m.service).name],
        ['zone', m.zone],
        ['state', !up ? 'down' : status.slow ? 'up, slow' : city.isCordoned(id) ? 'cordoned' : 'up']
    ];
    if (!up) return facts;
    facts.push(['load', `${city.telemetry.load(id, city.now).toFixed(1)} msg/s`]);
    const actor = world.actor<Ledger | EventLog | Control | Pump>(id);
    const group = city.groupOf(id);
    if (group)
        facts.push(['role', group.leading ? 'leader' : 'follower'], ['term', `${group.node.term}`], ['log / committed', `${group.node.lastIndex} / ${group.node.commitIndex}`]);
    if (actor instanceof Ledger) facts.push(['shard', `${actor.shard}`], ['keys held', `${actor.store.size}`], ['outbox', `${actor.outbox.length}`]);
    else if (actor instanceof EventLog) facts.push(['partitions', actor.partitions.map((p) => p.length).join(' / ')]);
    else if (actor instanceof Control) {
        const held = [...actor.leases].filter(([, l]) => l.expires > city.now);
        facts.push(['leases granted', `${held.length}`], ['apps at revision', `${actor.orchestrator.fleet.revision}`]);
    }
    const pump = actor instanceof Pump ? actor : undefined;
    if (pump) facts.push(['leases held', pump.holds(city.now).join(' ') || 'none'], ['dead letters', `${pump.deadLetters.length}`]);
    const store = city.derived(id);
    if (store instanceof Derived)
        facts.push(
            ['facts held', `${store.facts.size}`],
            ['read up to', [...store.next].map(([p, n]) => `${p}:${n}`).join(' ') || 'nothing'],
            ['behind the log', `${city.lag(id)}`],
            ['took effect twice', `${store.doubled}`]
        );
    const containers = city.containersOn(id);
    const fleet = city.fleet;
    if (containers && fleet) {
        facts.push(['cpu promised', `${fleet.cpuUsed(id)} / ${NODE_CPU}`], ['heard from', `${seconds(city.sinceBeat(id) * 1000)} ago`]);
    }
    return facts;
};

/** Instances a worker is running, with how each is doing. */
export const runningOn = (city: City, id: string) =>
    [...(city.containersOn(id)?.running.values() ?? [])].map((c) => ({
        name: c.name,
        state: c.hungAt !== undefined ? 'hung' : c.ready ? 'ready' : c.phase
    }));

export type Latency = { p50: number; p95: number; p99: number };

const quantiles = (values: number[]): Latency => {
    const sorted = [...values].sort((a, b) => a - b);
    const at = (q: number) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] : 0);
    return { p50: at(0.5), p95: at(0.95), p99: at(0.99) };
};

/** How writes have been doing over the last ten seconds, judged from their journeys. */
export const flowOf = (city: City) => {
    const now = city.now;
    const window = 10_000;
    const writes = city.env.journeys.recent.filter((j) => !j.id.endsWith('!'));
    const born = writes.filter((j) => j.born >= now - window);
    const home = writes.filter((j) => j.graph !== undefined && j.graph >= now - window);
    // judged once finished, or once late enough to have missed
    const judged = writes.filter((j) => j.born >= now - window - OBJECTIVE.ms && (j.graph !== undefined || now - j.born > OBJECTIVE.ms));
    const good = judged.filter((j) => j.graph !== undefined && j.graph - j.born <= OBJECTIVE.ms);
    const sli = judged.length ? good.length / judged.length : 1;
    return {
        produced: born.length / (window / 1000),
        applied: home.length / (window / 1000),
        sli,
        burn: (1 - sli) / (1 - OBJECTIVE.target),
        local: quantiles(home.map((j) => j.graph! - j.born)),
        remote: quantiles(writes.filter((j) => j.mirror !== undefined && j.mirror >= now - window).map((j) => j.mirror! - j.born)),
        /** Acknowledged, but not yet in the log. */
        outbox: writes.filter((j) => j.acked !== undefined && j.logged === undefined).length
    };
};

export type Stage = { label: string; from: number; to: number };

/** The hops of one write, as times after it was born. */
export const stagesOf = (j: { born: number; acked?: number; logged?: number; graph?: number; mirror?: number }): Stage[] => {
    const hops: [string, number | undefined, number | undefined][] = [
        ['accept + commit in ledger', j.born, j.acked],
        ['append to the event log', j.acked, j.logged],
        ['apply to the graph', j.logged, j.graph],
        ['ship to the other region', j.logged, j.mirror]
    ];
    return hops.flatMap(([label, from, to]) => (from === undefined || to === undefined ? [] : [{ label, from: from - j.born, to: Math.max(from, to) - j.born }]));
};

const finished = (j: { graph?: number; mirror?: number }) => j.graph !== undefined && j.mirror !== undefined;

/** The newest write to have reached both regions. */
export const latestJourney = (city: City) => city.env.journeys.recent.findLast((j) => finished(j) && !j.id.endsWith('!'));

/** The recent write that took longest to get everywhere. */
export const slowestJourney = (city: City, window = 15_000) => {
    let worst: ReturnType<typeof latestJourney>;
    const total = (j: { born: number; graph?: number; mirror?: number }) => Math.max(j.graph!, j.mirror!) - j.born;
    for (const j of city.env.journeys.recent) {
        if (j.born < city.now - window || !finished(j) || j.id.endsWith('!')) continue;
        if (!worst || total(j) > total(worst)) worst = j;
    }
    return worst;
};

/** The dependencies among services: who would feel it if another failed. */
export const blastRadius = (entity: string, links: readonly { from: string; to: string }[]) => {
    const dependants = new Registry<string[]>({ what: 'service' });
    for (const { from, to } of links) dependants.ensure(to, () => []).push(from);
    const reached = new Set<string>();
    const queue = [entity];
    while (queue.length) {
        for (const next of dependants.find(queue.shift()!) ?? []) {
            if (reached.has(next) || next === entity) continue;
            reached.add(next);
            queue.push(next);
        }
    }
    return [...reached].sort();
};

/** How a service is, from its machines: whole, hurt or gone. */
export const healthOf = (city: City, id: string): 'healthy' | 'degraded' | 'down' => {
    const own = MACHINES.filter((m) => m.service === id);
    const whole = own.filter((m) => city.world.isUp(m.id) && !city.world.network.status.get(m.id)?.slow).length;
    if (whole === own.length) return 'healthy';
    return own.some((m) => city.world.isUp(m.id)) ? 'degraded' : 'down';
};
