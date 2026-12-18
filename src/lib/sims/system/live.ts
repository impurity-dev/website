/**
 * The one city that runs while someone is playing: the engine, advanced by the frame's time,
 * with the faults the visitor can cause by hand. The 3D city only reads it.
 */
import { construct, type Make } from '#lib/core/make';
import { MACHINES, type Zone } from '#lib/sims/topology';
import { createCity, type City, type CityFactory } from './city';
import { SHARDS } from './partition';
import { Control } from './services/control';
import { EventLog } from './services/log';
import { Ledger } from './services/ledger';
import { Vitals } from './vitals';
import { token } from '#lib/core/scope';

/** Simulated time runs at this many times the clock on the wall. */
const SPEED = 1;
/** However long a frame took, never run more than this much at once. */
const MAX_FRAME = 0.1;

/** How a machine is, in a word. */
export type Health = 'ok' | 'slow' | 'down' | 'cordoned' | 'unheard';

export type Fault = { ok: true; said: string } | { ok: false; error: string };

export type LiveProps = {
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    seed?: number;
    /** Makes the city when it is first wanted. */
    cities?: CityFactory;
};

export class Live {
    protected readonly make: Make;
    private engine: City | undefined;
    private watched: Vitals | undefined;
    private readonly seed: number;
    private readonly cities: CityFactory;

    constructor(props: LiveProps = {}) {
        this.make = props.make ?? construct;
        const { seed = Math.floor(Math.random() * 1e6), cities = createCity } = props;
        this.seed = seed;
        this.cities = cities;
    }

    /** Built when first wanted, so a page that never shows the city never pays for it. */
    get city(): City {
        return (this.engine ??= this.cities({ seed: this.seed }));
    }

    /** What the city shows of itself beyond its machines: hot keys, partitions, terms. */
    get vitals(): Vitals {
        return (this.watched ??= this.make(Vitals, { city: this.city }));
    }

    get started() {
        return this.engine !== undefined;
    }

    /** Advance by a frame's time. */
    step = (seconds: number) => {
        this.city.run(Math.min(seconds, MAX_FRAME) * 1000 * SPEED);
        this.vitals.watch();
    };

    /** Send this share of the reads (0 to 1) to one key; 0 for the usual spread. */
    skew = (share: number) => void (this.city.workload.skew = Math.min(1, Math.max(0, share)));

    isUp = (machine: string) => this.city.world.isUp(machine);
    isSlow = (machine: string) => this.city.world.network.isSlow(machine);

    /** The machine currently leading its group (a ledger shard, the log, the control plane). */
    isLeader = (machine: string) => {
        const actor = this.city.world.actor<Ledger | EventLog | Control>(machine);
        return !!actor && 'group' in actor && this.isUp(machine) && actor.group.leading;
    };

    get bridgeCut() {
        return this.city.world.network.bridgeCut;
    }

    /** Work arriving a second, as the clients are sending it. */
    get load() {
        return this.city.workload.rate;
    }

    /** Break something: a machine, a whole service, a zone, or the bridge. */
    fail = (target: string): Fault => {
        const { world } = this.city;
        if (target === 'bridge') {
            world.cutBridge();
            return { ok: true, said: 'the bridge to the west region is cut' };
        }
        const zone = /^zone:?([abc])$/.exec(target)?.[1] as Zone | undefined;
        if (zone) {
            world.killZone(zone);
            return {
                ok: true,
                said: `zone ${zone} is lost: every ward is damaged, none destroyed`
            };
        }
        if (MACHINES.some((m) => m.id === target)) {
            world.kill(target);
            return { ok: true, said: `${target} is down` };
        }
        const service = world.of(target as never);
        if (service.length) {
            service.forEach(world.kill);
            return { ok: true, said: `every ${target} is down` };
        }
        return { ok: false, error: `fail: no machine, service or zone called '${target}'` };
    };

    /** Take a stateless machine out of service, or put it back. */
    cordon = (machine: string, on: boolean) => this.city.cordon(machine, on);

    /** Move one slot to a shard, or (with no slot) spread them evenly. */
    rebalance = (slot?: number, to?: number) => (slot === undefined || to === undefined ? this.city.evenOut() : this.city.moveSlot(slot, to));

    /** What the control plane has decided, as lines to read. */
    report = (what: 'slots' | 'jobs' | 'top' | 'logs', machine?: string): string[] => {
        if (what === 'top') return this.top();
        if (what === 'logs') return this.logs(machine);
        const control = this.city.controlView();
        if (!control) return ['the control plane is not up'];
        if (what === 'slots') {
            const { owners, move, version } = control.slots;
            const lines = Array.from({ length: SHARDS }, (_, shard) => {
                const mine = owners.flatMap((o, slot) => (o === shard ? [slot] : []));
                return `shard ${shard}: slots ${mine.join(' ') || '(none)'}`;
            });
            lines.push(move ? `moving slot ${move.slot} from shard ${move.from} to shard ${move.to} (${move.step})` : `no move in progress (version ${version})`);
            return lines;
        }
        const jobs = [...control.orchestrator.jobs.values()].slice(-6);
        if (!jobs.length) return ['no job has been made yet'];
        return jobs.map((j) => `${j.name.padEnd(12)} ${j.done ? 'done' : 'running'} on ${j.node ?? '(not placed)'} epoch ${j.epoch}`);
    };

    /** How every machine is, for a map: its state, and whether it leads its group. */
    health = (): Record<string, { state: Health; leader: boolean }> => {
        const nodes = this.city.controlView()?.orchestrator.nodes;
        return Object.fromEntries(
            MACHINES.map((m) => [
                m.id,
                {
                    state: !this.isUp(m.id) ? 'down' : this.city.isCordoned(m.id) ? 'cordoned' : nodes?.get(m.id)?.ready === false ? 'unheard' : this.isSlow(m.id) ? 'slow' : 'ok',
                    leader: this.isLeader(m.id)
                } as const
            ])
        );
    };

    /** What each machine is doing, busiest first: a line each, like `top`. */
    top = (): string[] => {
        const { city } = this;
        const nodes = city.controlView()?.orchestrator.nodes;
        const rows = MACHINES.map((m) => {
            const up = this.isUp(m.id);
            const state = !up ? 'DOWN' : city.isCordoned(m.id) ? 'cordoned' : nodes?.get(m.id)?.ready === false ? 'unheard' : this.isSlow(m.id) ? 'slow' : 'ok';
            const role = this.isLeader(m.id) ? 'leader' : '';
            const job = city.jobOn(m.id);
            const load = city.telemetry.load(m.id, city.now);
            return {
                load,
                line: `${m.id.padEnd(13)} ${m.service.padEnd(10)} ${state.padEnd(9)} ${load.toFixed(1).padStart(5)}/s  ${role.padEnd(7)} ${job ? `${job.name} ${Math.round(job.progress * 100)}%` : ''}`.trimEnd()
            };
        });
        const head = `${MACHINES.length} machines, ${rows.filter((r) => !r.line.includes(' DOWN ')).length} up; ${this.load.toFixed(0)} requests/s arriving; control leader ${city.controlLeader()?.self ?? 'none'}`;
        return [
            head,
            'machine       service    state      load  role    job',
            ...rows
                .sort((a, b) => b.load - a.load)
                .slice(0, 16)
                .map((r) => r.line)
        ];
    };

    /** The city's own log, newest last: all of it, or only what names a machine. */
    logs = (machine?: string): string[] => {
        const events = this.city.world.events.filter((e) => !machine || e.text.includes(machine));
        if (!events.length) return [machine ? `nothing logged about ${machine}` : 'nothing logged yet'];
        return events.slice(-14).map((e) => `${(e.at / 1000).toFixed(1).padStart(7)}s ${e.kind.padEnd(9)} ${e.text}`);
    };

    /** Follow a request: start one (no id) or read how far a started one has got. */
    trace = (id?: string): { id?: string; lines: string[]; done: boolean } => {
        const { city } = this;
        const started = id ?? city.trace();
        if (!started) return { lines: ['trace: the edge is down'], done: true };
        const trace = city.telemetry.traces.find(started);
        if (!trace) return { id: started, lines: ['trace: no such request'], done: true };
        const lines = trace.hops.map(
            (h) =>
                `${((h.at - trace.started) / 1000).toFixed(3).padStart(7)}s ${h.what === 'req' ? '->' : '<-'} ${h.from} ${h.what === 'req' ? 'asks' : h.ok === false ? `is refused (${h.error ?? 'no'}) by` : 'answers'} ${h.to}`
        );
        return { id: started, lines, done: !!trace.done };
    };

    repair = () => {
        this.city.world.repair();
    };
}

export const LIVE = token<Live>('live');
