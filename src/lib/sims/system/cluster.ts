/**
 * The city's machines on one clock and one network. Each machine runs one actor (the service
 * it is); the world delivers messages to it, ticks it in a fixed order, and carries the faults:
 * a machine dies and comes back with only what it had on disk, a zone is lost or cut off, the
 * bridge to the other region is cut. Pure and deterministic for a seed; all times are
 * simulated milliseconds.
 */
import { MACHINES, type StateMachineId, type ServiceId, type Zone } from '#lib/sims/topology';
import { Network, type Packet } from '#lib/sims/system/consensus/network';
import { seeded, type Random } from './random';

export const STEP = 10;

export type EventKind = 'fault' | 'recovery' | 'election' | 'failover' | 'request' | 'data' | 'shed' | 'schedule' | 'rollout' | 'violation';
export type LogEvent = { at: number; kind: EventKind; text: string };

/** What an actor can do: its machine and the world as it sees it. */
export type Context<M> = {
    now: number;
    random: Random;
    self: StateMachineId;
    send: (to: StateMachineId, message: M) => void;
    log: (kind: EventKind, text: string) => void;
};

export type Actor<M> = {
    /** Called every step while its machine is up. */
    tick?: (ctx: Context<M>) => void;
    receive?: (ctx: Context<M>, from: StateMachineId, message: M) => void;
    /** Back from a crash: only what was on disk survives. */
    restart?: (ctx: Context<M>) => void;
    /** For a node agent that stands beside a machine's service: first look at what arrives, and `true` keeps it from the service. */
    intercept?: (ctx: Context<M>, from: StateMachineId, message: M) => boolean;
};

const LOG_LIMIT = 600;

export type ClusterProps = {
    seed?: number;
    /** The wires between the machines; a test hands in one that drops or delays. The default carries on the cluster's own seeded stream. */
    network?: Network<unknown>;
};

export class Cluster<M> {
    now = 0;
    readonly random: Random;
    readonly network: Network<M>;
    readonly machines = MACHINES.map((m) => m.id);
    readonly events: LogEvent[] = [];
    private readonly actors = new Map<StateMachineId, Actor<M>>();
    /** The agents that stand beside the machines' services. */
    private readonly agents = new Map<StateMachineId, Actor<M>>();
    private carry = 0;
    /** What happens at a time, in order: scenarios schedule faults here. */
    private readonly timers: { at: number; run: () => void }[] = [];

    constructor(props: ClusterProps = {}) {
        const { seed = 1 } = props;
        this.random = seeded(seed);
        this.network = (props.network as Network<M> | undefined) ?? new Network<M>({ machines: this.machines, random: this.random });
    }

    /** Put the service's actor on a machine. */
    install = (id: StateMachineId, actor: Actor<M>) => void this.actors.set(id, actor);
    /** Put a node agent beside the machine's service. */
    attach = (id: StateMachineId, agent: Actor<M>) => void this.agents.set(id, agent);
    agent = <A extends Actor<M>>(id: StateMachineId) => this.agents.get(id) as A | undefined;
    actor = <A extends Actor<M>>(id: StateMachineId) => this.actors.get(id) as A | undefined;

    isUp = (id: StateMachineId) => this.network.isUp(id);

    log = (kind: EventKind, text: string) => {
        this.events.push({ at: this.now, kind, text });
        if (this.events.length > LOG_LIMIT) this.events.splice(0, this.events.length - LOG_LIMIT);
    };

    private readonly contexts = new Map<StateMachineId, Context<M>>();

    /** One context for each machine, with the time brought up to date, so a step makes none. */
    contextOf = (self: StateMachineId): Context<M> => {
        let ctx = this.contexts.get(self);
        if (!ctx) {
            ctx = {
                now: this.now,
                random: this.random,
                self,
                send: (to, message) => this.network.send(this.now, self, to, message),
                log: this.log
            };
            this.contexts.set(self, ctx);
        }
        ctx.now = this.now;
        return ctx;
    };

    at = (when: number, run: () => void) => {
        this.timers.push({ at: when, run });
        this.timers.sort((a, b) => a.at - b.at);
    };

    /** Machines of a service. */
    of = (service: ServiceId) => MACHINES.filter((m) => m.service === service).map((m) => m.id);

    // ── faults ─────────────────────────────────────────────────────────────────

    kill = (id: StateMachineId) => {
        if (!this.isUp(id)) return;
        this.network.setUp(id, false);
        this.log('fault', `${id} died`);
    };

    restart = (id: StateMachineId) => {
        if (this.isUp(id)) return;
        this.network.setUp(id, true);
        this.log('recovery', `${id} came back`);
        this.actors.get(id)?.restart?.(this.contextOf(id));
        this.agents.get(id)?.restart?.(this.contextOf(id));
    };

    killZone = (zone: Zone) => {
        this.log('fault', `zone ${zone} lost`);
        for (const m of MACHINES) if (m.zone === zone) this.kill(m.id);
    };

    restoreZone = (zone: Zone) => {
        for (const m of MACHINES) if (m.zone === zone) this.restart(m.id);
    };

    isolate = (zone: Zone) => {
        this.network.isolate(zone);
        this.log('fault', `zone ${zone} cut off from the other zones`);
    };

    cutBridge = () => {
        this.network.cutBridge();
        this.log('fault', 'the bridge to the west region is cut');
    };

    slow = (id: StateMachineId, slow = true) => {
        this.network.setSlow(id, slow);
        if (slow) this.log('fault', `${id} is slow`);
    };

    heal = () => {
        const had = this.network.faulty;
        this.network.heal();
        if (had) this.log('recovery', 'the network is whole again');
    };

    /** Undo every fault. */
    repair = () => {
        this.heal();
        this.network.loss = 0;
        this.network.stretch = 1;
        this.network.duplication = 0;
        this.network.delay = 0;
        this.network.wideDelay = 0;
        for (const id of this.machines) {
            this.slow(id, false);
            this.restart(id);
        }
    };

    // ── time ───────────────────────────────────────────────────────────────────

    /** Advance by `ms` of simulated time, in fixed steps. */
    run = (ms: number) => {
        this.carry += ms;
        while (this.carry >= STEP) {
            this.carry -= STEP;
            this.step();
        }
    };

    private step = () => {
        this.now += STEP;
        while (this.timers.length && this.timers[0].at <= this.now) this.timers.shift()!.run();
        for (const p of this.network.due(this.now)) this.deliver(p);
        for (const id of this.machines) {
            if (!this.isUp(id)) continue;
            this.actors.get(id)?.tick?.(this.contextOf(id));
            this.agents.get(id)?.tick?.(this.contextOf(id));
        }
        this.after();
    };

    /** The step's last word: checks and samples hook in here. */
    after: () => void = () => {};

    private deliver = (p: Packet<M>) => {
        const ctx = this.contextOf(p.to);
        const agent = this.agents.get(p.to);
        if (agent?.intercept?.(ctx, p.from, p.message)) return;
        this.actors.get(p.to)?.receive?.(ctx, p.from, p.message);
        agent?.receive?.(ctx, p.from, p.message);
    };
}
