/**
 * What the apps do for their users: requests arrive at the edge, are balanced over the
 * instances the control plane says are ready, and are answered unless that instance is gone,
 * cut off, hung or already carrying all it can. The edge learns which instances are ready by
 * asking the control plane every so often, so it is a little behind. A request that finds a
 * dead instance is tried once more on another.
 *
 * Simplification: this traffic is only counted, never sent through the machines of the
 * request path; it is the apps' own load, shown beside the city's.
 */
import type { Draws } from '#lib/core/data/rng';
import type { AppName } from '#lib/sims/system/services/fleet/fleet';
import { Tally } from '#lib/core/data/tally';
import type { StateMachineId } from '#lib/sims/topology';
import { idsOf } from '#lib/sims/system/directory';
import type { City } from '#lib/sims/system/city';
import type { Network } from '#lib/sims/system/consensus/network';
import type { Message } from '#lib/sims/system/messages';

const SERVING = {
    /** Requests a second one instance can carry before it turns them away. */
    capacity: 11,
    /** How often the edge asks which instances are ready. */
    ask: 400,
    window: 10_000,
    sample: 500,
    history: 120,
    /** How long a request is shown crossing, for those who draw it. */
    shown: 520
} as const;

export type AppSample = { at: number; ok: number; failed: number; ready: number; pending: number };
type Endpoints = Partial<Record<AppName, { name: string; node: StateMachineId }[]>>;

export type ServingProps = {
    /** Milliseconds a step of the city is. */
    step: number;
    /** Requests a second each app is sent. */
    load: Tally<AppName>;
    dice: Draws;
    /** The machines: which are up, and which can reach which (and how much is lost). */
    cluster: {
        isUp: (id: StateMachineId) => boolean;
        network: Pick<Network<Message>, 'reachable' | 'loss'>;
    };
    /** The control plane's copy of the fleet, if it can be asked, and what each machine runs. */
    city: Pick<City, 'fleet' | 'containersOn'>;
};

export class Serving {
    served = 0;
    failed = 0;
    readonly history: AppSample[] = [];
    /** The last requests, for drawing: where they went and when. */
    readonly shown: { at: number; to: StateMachineId; ok: boolean }[] = [];
    private endpoints: Endpoints = {};
    private asked = -Infinity;
    private turn = 0;
    private traffic: { at: number; ok: boolean }[] = [];
    private readonly owed = new Tally();
    private carried = new Tally();
    private second = 0;
    private sampled = 0;

    constructor(private readonly props: ServingProps) {}

    tick = (now: number) => {
        const edge = idsOf('ingress').find((id) => this.props.cluster.isUp(id));
        while (this.shown.length && now - this.shown[0].at >= SERVING.shown) this.shown.shift();
        if (edge) {
            if (now - this.asked >= SERVING.ask) {
                this.asked = now;
                const fleet = this.props.city.fleet;
                if (fleet) {
                    const byApp: Endpoints = {};
                    for (const i of fleet.instances.values()) if (i.ready && i.node) (byApp[i.app] ??= []).push({ name: i.name, node: i.node });
                    this.endpoints = byApp;
                }
            }
            const second = Math.floor(now / 1000);
            if (second !== this.second) {
                this.second = second;
                this.carried.clear();
            }
            for (const [app, rate] of this.props.load) {
                this.owed.add(app, (rate * this.props.step) / 1000);
                for (; this.owed.get(app) >= 1; this.owed.add(app, -1)) this.serve(app, edge, now);
            }
        }
        if (now - this.sampled >= SERVING.sample) this.measure(now);
    };

    /** Whether a request sent to an instance would be answered. */
    private answers = (name: string, node: StateMachineId, edge: StateMachineId) => {
        if (!this.props.cluster.isUp(node) || !this.props.cluster.network.reachable(edge, node)) return false;
        const c = this.props.city.containersOn(node)?.running.find(name);
        if (!c || c.phase !== 'Running' || !c.ready || c.hungAt !== undefined) return false;
        if (this.props.dice.next() < this.props.cluster.network.loss ** 2) return false;
        const carried = this.carried.get(name);
        if (carried >= SERVING.capacity) return false;
        this.carried.set(name, carried + 1);
        return true;
    };

    private serve = (app: AppName, edge: StateMachineId, now: number) => {
        const pool = this.endpoints[app] ?? [];
        let ok = false;
        let target: StateMachineId | undefined;
        // one retry on a different instance covers one that has just gone
        for (let attempt = 0; attempt < 2 && !ok && pool.length; attempt++) {
            const endpoint = pool[this.turn++ % pool.length];
            target = endpoint.node;
            ok = this.answers(endpoint.name, endpoint.node, edge);
        }
        if (ok) this.served++;
        else this.failed++;
        this.traffic.push({ at: now, ok });
        if (target && (this.traffic.length % 4 === 0 || !ok)) this.shown.push({ at: now, to: target, ok });
    };

    /** Over the last ten seconds. */
    get recent() {
        const ok = this.traffic.filter((r) => r.ok).length;
        const total = this.traffic.length;
        return { ok, total, success: total ? ok / total : 1 };
    }

    private measure = (now: number) => {
        this.sampled = now;
        this.traffic = this.traffic.filter((r) => r.at > now - SERVING.window);
        const since = this.traffic.filter((r) => r.at > now - SERVING.sample);
        const rate = 1000 / SERVING.sample;
        const fleet = this.props.city.fleet;
        this.history.push({
            at: now,
            ok: since.filter((r) => r.ok).length * rate,
            failed: since.filter((r) => !r.ok).length * rate,
            ready: fleet ? fleet.readyCount : 0,
            pending: fleet ? fleet.pending : 0
        });
        if (this.history.length > SERVING.history) this.history.shift();
    };
}
