/**
 * What runs the city's machines: node agents report, controllers watch, a scheduler places
 * work. All of it is state in the control plane's log, so every member agrees and a new leader
 * carries on from what was committed.
 *
 * - **Node agents** (`agent.ts`, one beside every machine) send a heartbeat and do what the
 *   leader's orders say. Cut off, an agent carries on with what it was last told.
 * - **Node lifecycle controller**: a machine silent for `grace` is marked NotReady; one that
 *   speaks again is Ready. The leader distrusts its own view for `grace` after it takes over,
 *   since it has heard nobody yet, and holds work back when most of the fleet looks silent
 *   at once (the likelier fault is the leader's own).
 * - **Job controller and scheduler**: every `jobEvery` a job is made (a compaction pass); the
 *   scheduler gives it to the Ready, uncordoned worker with the least to do, under a new epoch
 *   each time it is placed. A machine that lost the job and still finishes it is fenced: its
 *   completion names an old epoch and counts for nothing.
 * - **Cordon**: the operator can take a stateless machine out of service; refused if no other
 *   instance of that service would be left serving.
 *
 * Simplification: a job's work is a delay with nothing in it. What is real is the placing, the
 * fencing and the loss of its machine, not the work.
 */
import { construct, type Make } from '#lib/core/make';
import { Tally } from '#lib/core/tally';
import { Registry } from '#lib/core/registry';
import { MACHINES, type StateMachineId, type ServiceId } from '#lib/sims/topology';
import type { Safety } from '#lib/sims/system/safety';
import { Fleet, isFleetEntry, type FleetEntry, type InstanceReport, type Planning, type Worker } from './fleet';

export const ORCH = {
    /** Silence after which a machine is NotReady. */
    grace: 5000,
    beat: 1000,
    jobEvery: 20_000,
    jobRun: 3000,
    /** How long to wait for a proposal before making it again. */
    again: 2000,
    /** Jobs kept in the record. */
    keep: 12
} as const;

/** The machines a job may be placed on. */
export const WORKERS: readonly ServiceId[] = ['consumers', 'batch'];
/** The machines an operator may take out of service: they hold nothing. */
export const CORDONABLE: readonly ServiceId[] = ['ingress', 'registry', 'gateway', 'platform'];

export type NodeState = { ready: boolean; cordoned: boolean; draining: boolean };
export type JobState = { name: string; node?: StateMachineId; epoch: number; done: boolean };

export type OrchEntry =
    | { t: 'node'; id: StateMachineId; ready: boolean }
    | { t: 'cordon'; id: StateMachineId; on: boolean; drain?: boolean }
    | { t: 'job-new'; name: string }
    | { t: 'job-assign'; name: string; node: StateMachineId; epoch: number }
    | { t: 'job-done'; name: string; node: StateMachineId; epoch: number }
    | FleetEntry;

export type Proposal = { id: string; data: OrchEntry };

const serviceOf = new Map(MACHINES.map((m) => [m.id, m.service]));

export type OrchestratorProps = {
    /** Makes the parts this builds for itself; the default calls `new`. */
    make?: Make;
    safety: Safety;
};

export class Orchestrator {
    protected readonly make: Make;
    readonly nodes = new Map<StateMachineId, NodeState>();
    readonly jobs = new Registry<JobState>({ what: 'job' });
    /** Completions refused because they named an epoch that had passed. */
    fenced = 0;
    completed = 0;
    /** The leader's own hearing: nothing replicated. */
    private readonly beats = new Map<StateMachineId, number>();
    private readonly asked = new Tally();
    /** The apps and where their instances run. */
    readonly fleet: Fleet;

    private readonly safety: Safety;

    constructor(props: OrchestratorProps) {
        this.make = props.make ?? construct;
        const { safety } = props;
        this.safety = safety;
        this.fleet = this.make(Fleet, { safety });
        this.reset();
    }

    reset = () => {
        this.nodes.clear();
        for (const m of MACHINES) this.nodes.set(m.id, { ready: true, cordoned: false, draining: false });
        this.fleet.reset();
        this.jobs.clear();
        this.beats.clear();
        this.asked.clear();
        this.fenced = 0;
        this.completed = 0;
    };

    /** A new leader has heard no one yet. */
    forgetHearing = () => {
        this.beats.clear();
        this.asked.clear();
        this.fleet.forgetHearing();
    };

    heard = (node: StateMachineId, now: number, instances: readonly InstanceReport[] = []) => {
        this.beats.set(node, now);
        this.fleet.heard(node, instances);
    };

    /** How long a machine has been silent to this leader. */
    silence = (node: StateMachineId, now: number, since: number) => now - (this.beats.get(node) ?? since);

    /** What a machine should be doing, as committed. */
    ordersFor = (node: StateMachineId) => ({
        cordoned: this.nodes.get(node)?.cordoned ?? false,
        jobs: [...this.jobs.values()].filter((j) => !j.done && j.node === node).map((j) => ({ name: j.name, epoch: j.epoch })),
        instances: this.fleet.assigned(node)
    });

    /** Whether a completion is from the holder of the job as it now stands. */
    current = (name: string, node: StateMachineId, epoch: number) => {
        const job = this.jobs.find(name);
        return !!job && !job.done && job.node === node && job.epoch === epoch;
    };

    /** The machines that run apps, as the loops see them. */
    private workers = (): Map<StateMachineId, Worker> => new Map([...this.nodes].filter(([id]) => WORKERS.includes(serviceOf.get(id)!)));

    apply = (data: OrchEntry) => {
        if (isFleetEntry(data)) return this.fleet.apply(data, this.nodes);
        if (data.t === 'node') {
            const n = this.nodes.get(data.id);
            if (n) {
                n.ready = data.ready;
                this.fleet.nodeReady(data.id, data.ready);
            }
        } else if (data.t === 'cordon') {
            const n = this.nodes.get(data.id);
            if (n) {
                n.cordoned = data.on;
                n.draining = data.on && !!data.drain;
            }
        } else if (data.t === 'job-new') {
            if (this.jobs.has(data.name)) return;
            this.jobs.put(data.name, { name: data.name, epoch: 0, done: false });
            for (const old of [...this.jobs.names()].slice(0, -ORCH.keep)) this.jobs.delete(old);
        } else if (data.t === 'job-assign') {
            const job = this.jobs.find(data.name);
            if (!job || job.done || data.epoch !== job.epoch + 1) return;
            job.node = data.node;
            job.epoch = data.epoch;
            this.safety.granted(`job/${data.name}`, data.epoch, data.node);
        } else {
            const job = this.jobs.find(data.name);
            if (!job) return;
            if (!this.current(data.name, data.node, data.epoch)) {
                this.fenced++;
                return;
            }
            this.safety.check(
                'stale-fenced',
                job.epoch === data.epoch && job.node === data.node,
                () => `${data.node} finished ${data.name} at epoch ${data.epoch}; it is at ${job.epoch}`
            );
            job.done = true;
            this.completed++;
        }
    };

    private once = (key: string, now: number) => {
        const at = this.asked.find(key);
        if (at !== undefined && now - at < ORCH.again) return false;
        this.asked.set(key, now);
        return true;
    };

    /** What the leader asks to have committed next; level-triggered, so asking twice does no harm. */
    plan = (now: number, since: number, env?: Pick<Planning, 'random' | 'load' | 'note'>): Proposal[] => {
        if (now - since < ORCH.grace) return [];
        const out: Proposal[] = [];
        const ids = [...this.nodes.keys()];
        const silent = new Set(ids.filter((id) => now - (this.beats.get(id) ?? since) > ORCH.grace));
        for (const id of ids) {
            const node = this.nodes.get(id)!;
            const ready = !silent.has(id);
            if (node.ready !== ready && this.once(`node/${id}/${ready}`, now)) out.push({ id: `nd:${id}:${now}`, data: { t: 'node', id, ready } });
        }
        // most of the fleet silent at once: more likely this leader's own trouble, so move nothing
        if (silent.size > ids.length / 2) return out;
        if (env)
            for (const p of this.fleet.plan({
                ...env,
                now,
                workers: this.workers(),
                silence: (id) => this.silence(id, now, since),
                once: (key) => this.once(key, now)
            }))
                out.push(p);
        const index = Math.floor(now / ORCH.jobEvery);
        const name = `compact/${index}`;
        if (index >= 1 && !this.jobs.has(name) && this.once(`new/${name}`, now)) out.push({ id: `jn:${name}`, data: { t: 'job-new', name } });
        for (const job of this.jobs.values()) {
            if (job.done) continue;
            const holder = job.node ? this.nodes.get(job.node) : undefined;
            if (holder?.ready && !holder.cordoned) continue;
            const to = this.pick(job, silent);
            const epoch = job.epoch + 1;
            if (to && this.once(`assign/${job.name}/${epoch}`, now))
                out.push({
                    id: `ja:${job.name}:${epoch}`,
                    data: { t: 'job-assign', name: job.name, node: to, epoch }
                });
        }
        return out;
    };

    /** The worker with the least to do, among those that may take work. */
    private pick = (job: JobState, silent: ReadonlySet<StateMachineId>): StateMachineId | undefined => {
        const load = (id: StateMachineId) => [...this.jobs.values()].filter((j) => !j.done && j.node === id).length;
        const ok = [...this.nodes]
            .filter(([id, n]) => n.ready && !n.cordoned && !silent.has(id) && WORKERS.includes(serviceOf.get(id)!))
            .map(([id]) => id)
            .sort((a, b) => load(a) - load(b) || a.localeCompare(b));
        if (!ok.length) return undefined;
        // jobs take turns among the equally idle, so no one machine always gets the work
        const least = ok.filter((id) => load(id) === load(ok[0]));
        return least[Number(job.name.split('/')[1]) % least.length];
    };

    /** Whether an operator may take this machine out of service, and if not, why not. */
    mayCordon = (id: StateMachineId): string | undefined => {
        const service = serviceOf.get(id);
        if (!service) return `no machine called '${id}'`;
        const worker = WORKERS.includes(service);
        if (!CORDONABLE.includes(service) && !worker) return `${id} holds state or takes part in a quorum: only stateless machines can be cordoned`;
        // a worker's work can go to any other worker
        const others = [...this.nodes].filter(
            ([other, n]) => other !== id && (worker ? WORKERS.includes(serviceOf.get(other)!) : serviceOf.get(other) === service) && n.ready && !n.cordoned
        );
        return others.length ? undefined : `no other ${worker ? 'worker' : service} would be left serving`;
    };
}
